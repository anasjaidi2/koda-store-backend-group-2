import mongoose from 'mongoose';
import Order from '../models/Order.model.js';
import Product from '../models/Product.js';


const CANCELLABLE_STATUSES = new Set(['pending', 'confirmed']);

// الحالات الصالحة في موديل Order للفلترة
const VALID_ORDER_STATUSES = new Set([
  'pending',
  'confirmed',
  'processing',
  'shipped',
  'delivered',
  'cancelled',
  'returned'
]);

// إرجاع كميات المنتجات إلى المخزون مرة واحدة بأمان
const restoreOrderStockOnce = async (orderId, items = []) => {
  if (!Array.isArray(items) || items.length === 0) return;

  // تأمين إضافي يمنع إرجاع المخزون مرتين لنفس الطلب
  const claimed = await Order.findOneAndUpdate(
    { _id: orderId, stockRestored: { $ne: true } },
    { $set: { stockRestored: true } },
    { new: true }
  );

  if (!claimed) return;

  await Promise.all(
    items.map((item) => {
      if (!item?.product || !item?.quantity) return Promise.resolve();
      return Product.findByIdAndUpdate(item.product, {
        $inc: { stock: Number(item.quantity) }
      });
    })
  );
};

// عرض سجل طلبات العميل الحالي مع دعم الترقيم والفلترة حسب الحالة
export const getMyOrders = async (req, res, next) => {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 10));

    const filter = { user: req.user._id };
    if (req.query.status !== undefined) {
      const status = String(req.query.status).trim();
      if (!VALID_ORDER_STATUSES.has(status)) {
        return res.status(400).json({
          error: {
            code: 'INVALID_STATUS',
            message: 'Invalid order status filter'
          }
        });
      }
      filter.status = status;
    }

    const [orders, total] = await Promise.all([
      Order.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Order.countDocuments(filter)
    ]);

    return res.status(200).json({
      data: {
        orders,
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.max(1, Math.ceil(total / limit)),
          hasNext: page * limit < total
        }
      }
    });
  } catch (err) {
    return next(err);
  }
};

// عرض تفاصيل طلب محدد يخص العميل الحالي فقط
export const getMyOrderById = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        error: {
          code: 'INVALID_ID',
          message: 'Invalid order ID'
        }
      });
    }

    const order = await Order.findById(id).lean();
    if (!order) {
      return res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'Order not found'
        }
      });
    }

    if (String(order.user) !== String(req.user._id)) {
      return res.status(403).json({
        error: {
          code: 'FORBIDDEN',
          message: 'You do not have permission to view this order'
        }
      });
    }

    return res.status(200).json({ data: { order } });
  } catch (err) {
    return next(err);
  }
};

// إلغاء طلب يخص العميل الحالي إذا كانت حالته pending أو confirmed فقط مع إرجاع المخزون مرة واحدة
export const cancelMyOrder = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        error: {
          code: 'INVALID_ID',
          message: 'Invalid order ID'
        }
      });
    }

    const order = await Order.findById(id);
    if (!order) {
      return res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'Order not found'
        }
      });
    }

    if (String(order.user) !== String(req.user._id)) {
      return res.status(403).json({
        error: {
          code: 'FORBIDDEN',
          message: 'You do not have permission to cancel this order'
        }
      });
    }

    if (order.status === 'cancelled') {
      return res.status(409).json({
        error: {
          code: 'ALREADY_CANCELLED',
          message: 'Order is already cancelled'
        }
      });
    }

    if (!CANCELLABLE_STATUSES.has(order.status)) {
      return res.status(400).json({
        error: {
          code: 'INVALID_STATUS_TRANSITION',
          message: 'Order can only be cancelled when status is pending or confirmed'
        }
      });
    }

    order.status = 'cancelled';
    order.cancelledAt = new Date();
    await order.save();

    await restoreOrderStockOnce(order._id, order.items);

    const updatedOrder = await Order.findById(order._id).lean();
    return res.status(200).json({ data: { order: updatedOrder } });
  } catch (err) {
    return next(err);
  }
};