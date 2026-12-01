import mongoose from 'mongoose';
import Order from '../models/Order.model.js';
import Product from '../models/Product.js';

const CANCELLABLE_STATUSES = ['pending', 'confirmed', 'processing'];

export const cancelOrderAndRestoreStock = async (orderId, userId) => {
    const session = await mongoose.startSession();

    try {
        let cancelledOrder;

        await session.withTransaction(async () => {
            cancelledOrder = await Order.findOneAndUpdate(
                {
                    _id: orderId,
                    user: userId,
                    status: { $in: CANCELLABLE_STATUSES },
                    stockRestoredAt: null
                },
                {
                    $set: {
                        status: 'cancelled',
                        cancelledAt: new Date(),
                        stockRestoredAt: new Date()
                    }
                },
                {
                    new: true,
                    session
                }
            );

            if (!cancelledOrder) {
                const error = new Error(
                    'Order not found, already cancelled, or cannot be cancelled'
                );
                error.statusCode = 409;
                throw error;
            }

            for (const item of cancelledOrder.items) {
                const result = await Product.updateOne(
                    { _id: item.product },
                    { $inc: { stock: item.quantity } },
                    { session }
                );

                if (result.matchedCount === 0) {
                    throw new Error(`Product ${item.product} not found`);
                }
            }
        });

        return cancelledOrder;
    } finally {
        await session.endSession();
    }
};