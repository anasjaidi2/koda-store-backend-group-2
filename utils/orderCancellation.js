import mongoose from 'mongoose';
import Order from '../models/Order.model.js';
import Product from '../models/Product.js';
import { httpError } from './httpError.js';
import { sendOrderEmail } from '../services/orderEmail.service.js';

export const cancellableOrderStatuses = ['pending', 'confirmed'];

export const cancelOrderAndRestoreStock = async (id, { userId, adminNote } = {}) => {
  const filter = { _id: id };
  if (userId) filter.user = userId;
  const session = await mongoose.startSession();
  let cancelledOrder;
  try {
    cancelledOrder = await session.withTransaction(async () => {
      const now = new Date();
      const changes = { status: 'cancelled', cancelledAt: now, stockRestoredAt: now };
      if (adminNote !== undefined) changes.adminNote = adminNote;
      const order = await Order.findOneAndUpdate(
        { ...filter, status: { $in: cancellableOrderStatuses }, stockRestoredAt: null },
        { $set: changes },
        { new: true, session, runValidators: true },
      );
      if (!order) {
        const exists = await Order.exists(filter).session(session);
        if (!exists) throw httpError(404, 'NOT_FOUND', 'Order not found');
        throw httpError(409, 'INVALID_STATUS_TRANSITION', 'Order cannot be cancelled in its current status');
      }

      for (const item of order.items) {
        // A deleted product has no inventory row to restore.
        await Product.updateOne({ _id: item.product }, { $inc: { stock: item.quantity } }, { session });
      }
      return order;
    });
  } finally {
    await session.endSession();
  }

  await sendOrderEmail(cancelledOrder._id, 'cancelled');
  return cancelledOrder;
};
