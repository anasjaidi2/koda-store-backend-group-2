import mongoose from 'mongoose';
import Order from '../models/Order.model.js';
import { cancelOrderAndRestoreStock } from '../utils/orderCancellation.js';

const VALID_ORDER_STATUSES = new Set([
  'pending',
  'confirmed',
  'processing',
  'shipped',
  'delivered',
  'cancelled',
  'returned'
]);

// Keep internal notes out of every customer-facing order response.
const customerOrder = ({ adminNote: _adminNote, ...order }) => order;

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
        orders: orders.map(customerOrder),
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

    return res.status(200).json({ data: { order: customerOrder(order) } });
  } catch (err) {
    return next(err);
  }
};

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

    const existingOrder = await Order.findById(id).lean();
    if (!existingOrder) {
      return res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'Order not found'
        }
      });
    }

    if (String(existingOrder.user) !== String(req.user._id)) {
      return res.status(403).json({
        error: {
          code: 'FORBIDDEN',
          message: 'You do not have permission to cancel this order'
        }
      });
    }

    const updatedOrder = await cancelOrderAndRestoreStock(id, { userId: req.user._id });
    return res.status(200).json({ data: { order: customerOrder(updatedOrder.toObject()) } });
  } catch (err) {
    return next(err);
  }
};
