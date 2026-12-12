import User from '../models/User.model.js';
import Order from '../models/Order.model.js';
import { cancelOrderAndRestoreStock } from '../utils/orderCancellation.js';
import { httpError } from '../utils/httpError.js';
import Cart from '../models/Cart.model.js';
import Wishlist from '../models/Wishlist.model.js';
import Product from '../models/Product.js';
import { sendOrderEmail } from '../services/orderEmail.service.js';

const userFields = 'username email phone avatar role isVerified addresses createdAt updatedAt';
const customerFields = 'username email phone';
const objectId = /^[a-f\d]{24}$/i;
const orderSorts = {
  newest: { createdAt: -1, _id: -1 },
  oldest: { createdAt: 1, _id: 1 },
  totalAsc: { totalPrice: 1, _id: 1 },
  totalDesc: { totalPrice: -1, _id: -1 },
};

const searchRegex = (value) => new RegExp(
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
  'i',
);

const list = async (model, query, filter, page, limit) => {
  const [data, total] = await Promise.all([
    query.skip((page - 1) * limit).limit(limit).lean(),
    model.countDocuments(filter),
  ]);
  return { data, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
};

const userInput = ({ username, email, password, phone, avatar, role }) =>
  Object.fromEntries(Object.entries({ username, email, password, phone, avatar, role })
    .filter(([, value]) => value !== undefined));

const saveUser = async (user) => {
  try {
    return await user.save();
  } catch (error) {
    if (error.code === 11000) throw httpError(409, 'EMAIL_IN_USE', 'Email is already in use');
    if (error.name === 'ValidationError') {
      throw httpError(422, 'VALIDATION_ERROR', 'Check the user fields and password requirements');
    }
    throw error;
  }
};

const findUser = async (id) => {
  const user = await User.findById(id).select(userFields);
  if (!user) throw httpError(404, 'NOT_FOUND', 'User not found');
  return user;
};

export const listUsers = async (req, res) => {
  const { search, role, page, limit } = req.valid.query;
  const filter = {};
  if (role) filter.role = role;
  if (search) {
    const pattern = searchRegex(search);
    filter.$or = [{ username: pattern }, { email: pattern }, { phone: pattern }];
  }
  const query = User.find(filter).select(userFields).sort({ createdAt: -1, _id: -1 });
  res.json(await list(User, query, filter, page, limit));
};

export const getUser = async (req, res) => {
  res.json({ data: await findUser(req.valid.params.id) });
};

export const createUser = async (req, res) => {
  const user = await saveUser(new User(userInput(req.valid.body)));
  res.status(201).json({ data: user });
};

export const updateUser = async (req, res) => {
  const user = await findUser(req.valid.params.id);
  user.set(userInput(req.valid.body));
  if (user.isModified('role') || user.isModified('password')) user.tokens = [];
  await saveUser(user);
  res.json({ data: user });
};

export const deleteUser = async (req, res) => {
  const user = await User.findByIdAndDelete(req.valid.params.id).select('_id');
  if (!user) throw httpError(404, 'NOT_FOUND', 'User not found');
  res.status(204).end();
};

export const listOrders = async (req, res) => {
  const { search, status, paymentMethod, paymentStatus, from, to, sort, page, limit } = req.valid.query;
  const filter = {};
  if (status) filter.status = status;
  if (paymentMethod) filter.paymentMethod = paymentMethod;
  if (paymentStatus) filter.paymentStatus = paymentStatus;
  if (from || to) {
    filter.createdAt = { ...(from && { $gte: from }), ...(to && { $lte: to }) };
  }
  if (search) {
    const pattern = searchRegex(search);
    const customers = await User.find({ $or: [{ username: pattern }, { email: pattern }] }).distinct('_id');
    filter.$or = [
      { user: { $in: customers } },
      { 'shippingAddress.fullName': pattern },
      { 'shippingAddress.phone': pattern },
    ];
    if (objectId.test(search)) filter.$or.push({ _id: search });
  }
  const query = Order.find(filter).populate('user', customerFields).sort(orderSorts[sort]);
  res.json(await list(Order, query, filter, page, limit));
};

export const getOrder = async (req, res) => {
  const order = await Order.findById(req.valid.params.id).populate('user', customerFields).lean();
  if (!order) throw httpError(404, 'NOT_FOUND', 'Order not found');
  res.json({ data: order });
};

const nextStatus = {
  pending: 'confirmed',
  confirmed: 'processing',
  processing: 'shipped',
  shipped: 'delivered',
  delivered: 'returned',
};

export const updateOrderStatus = async (req, res) => {
  const { id } = req.valid.params;
  const { status, adminNote } = req.valid.body;
  const current = await Order.findById(id).select('status adminNote');
  if (!current) throw httpError(404, 'NOT_FOUND', 'Order not found');

  if (status === 'cancelled' && status !== current.status) {
    const order = await cancelOrderAndRestoreStock(id, { adminNote });
    return res.json({ data: { _id: order._id, status: order.status, adminNote: order.adminNote } });
  }

  const changes = {};
  let statusChanged = false;
  if (adminNote !== undefined) changes.adminNote = adminNote;
  if (status && status !== current.status) {
    if (nextStatus[current.status] !== status) {
      throw httpError(409, 'INVALID_STATUS_TRANSITION', 'Order cannot move to the requested status');
    }
    changes.status = status;
    statusChanged = true;
    if (status === 'delivered') changes.deliveredAt = new Date();
  }

  if (Object.keys(changes).length === 0) return res.json({ data: current });

  const order = await Order.findOneAndUpdate(
    { _id: id, status: current.status },
    { $set: changes },
    { new: true, runValidators: true, projection: 'status adminNote' },
  );
  if (!order) throw httpError(409, 'ORDER_CHANGED', 'Order changed. Reload it before retrying');
  if (statusChanged && ['confirmed', 'shipped', 'delivered', 'returned'].includes(status)) {
    await sendOrderEmail(order._id, status);
  }
  return res.json({ data: order });
};

const cartUserFields = 'username email phone avatar';
const wishlistUserFields = 'username email phone avatar';

export const listCarts = async (req, res) => {
  const { page, limit } = req.valid.query;

  const filter = {
    'items.0': { $exists: true },
  };

  const query = Cart.find(filter)
    .populate('user', cartUserFields)
    .populate('items.product', 'name price discountPrice images isActive')
    .sort({ updatedAt: -1, _id: -1 });

  res.json(await list(Cart, query, filter, page, limit));
};


export const listWishlists = async (req, res) => {
  const { page, limit } = req.valid.query;

  const filter = {};

  const query = Wishlist.find(filter)
    .populate('user', wishlistUserFields)
    .sort({ updatedAt: -1, _id: -1 });

  res.json(await list(Wishlist, query, filter, page, limit));
};

export const getTopWishlistedProducts = async (req, res) => {
  const products = await Wishlist.aggregate([
    {
      $unwind: '$products',
    },
    {
      $group: {
        _id: '$products',
        wishlistCount: { $sum: 1 },
      },
    },
    {
      $sort: {
        wishlistCount: -1,
        _id: 1,
      },
    },
    {
      $limit: 10,
    },
    {
      $lookup: {
        from: Product.collection.name,
        localField: '_id',
        foreignField: '_id',
        as: 'product',
      },
    },
    {
      $unwind: '$product',
    },
    {
      $project: {
        _id: 0,
        product: {
          _id: '$product._id',
          name: '$product.name',
          price: '$product.price',
          discountPrice: '$product.discountPrice',
          images: '$product.images',
          isActive: '$product.isActive',
        },
        wishlistCount: 1,
      },
    },
  ]);

  res.json({ data: products });
};
