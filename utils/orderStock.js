import { cancelOrderAndRestoreStock as cancelOrder } from './orderCancellation.js';

export const cancelOrderAndRestoreStock = (orderId, userId) => cancelOrder(orderId, { userId });
