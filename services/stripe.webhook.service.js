import Order from '../models/Order.model.js';
import { sendOrderEmail } from './orderEmail.service.js';

async function findOrderForEventObject(obj, eventType) {
  const orderId = obj?.metadata?.orderId;
  if (orderId) {
    const byId = await Order.findById(orderId);
    if (byId) return byId;
  }

  if (obj?.object === 'payment_intent' || eventType?.startsWith('payment_intent.')) {
    if (!obj?.id) return null;
    return Order.findOne({ stripePaymentIntentId: obj.id });
  }

  if (obj?.id) {
    const bySession = await Order.findOne({ stripeSessionId: obj.id });
    if (bySession) return bySession;
  }

  if (obj?.payment_intent) {
    const byIntent = await Order.findOne({ stripePaymentIntentId: obj.payment_intent });
    if (byIntent) return byIntent;
  }

  return null;
}

async function markOrderPaid(order, paymentIntentId) {
  if (!order) return { order: null, transitioned: false };

  if (order.paymentStatus === 'paid') {
    return { order, transitioned: false };
  }

  const now = new Date();
  const changes = {
    paymentStatus: 'paid',
    paidAt: order.paidAt || now,
  };
  if (paymentIntentId) changes.stripePaymentIntentId = paymentIntentId;
  const confirmationTransition = order.status === 'pending';
  if (confirmationTransition) changes.status = 'confirmed';

  const filter = {
    _id: order._id,
    paymentStatus: { $ne: 'paid' },
  };
  filter.status = confirmationTransition
    ? 'pending'
    : { $in: ['confirmed', 'processing', 'shipped', 'delivered', 'returned'] };

  const updatedOrder = await Order.findOneAndUpdate(
    filter,
    { $set: changes },
    { new: true, runValidators: true },
  );

  if (updatedOrder) {
    return {
      order: updatedOrder,
      transitioned: confirmationTransition,
    };
  }

  const persistedOrder = await Order.findById(order._id);

  return {
    order: persistedOrder,
    transitioned: false,
  };
}

async function markOrderPaymentFailed(order, paymentIntentId) {
  if (!order) return null;

  if (order.paymentStatus === 'paid') {
    return order;
  }

  const changes = { paymentStatus: 'failed' };
  if (paymentIntentId && !order.stripePaymentIntentId) {
    changes.stripePaymentIntentId = paymentIntentId;
  }

  const updatedOrder = await Order.findOneAndUpdate(
    { _id: order._id, paymentStatus: { $ne: 'paid' } },
    { $set: changes },
    { new: true, runValidators: true },
  );
  if (updatedOrder) return updatedOrder;

  const persistedOrder = await Order.findById(order._id);
  return persistedOrder || order;
}

export async function handleStripeWebhookEvent(event) {
  const obj = event?.data?.object;
  if (!obj) return { handled: false, reason: 'MISSING_EVENT_OBJECT' };

  switch (event.type) {
    case 'checkout.session.completed': {
      const order = await findOrderForEventObject(obj, event.type);
      if (!order) return { handled: false, reason: 'ORDER_NOT_FOUND' };

      const paymentIntentId =
        typeof obj.payment_intent === 'string' ? obj.payment_intent : obj.payment_intent?.id;

      if (obj.payment_status === 'paid' || obj.payment_status === 'no_payment_required') {
        const paymentResult = await markOrderPaid(order, paymentIntentId);
        if (paymentResult.transitioned) {
          await sendOrderEmail(order._id, 'confirmed');
        }
        return {
          handled: true,
          orderId: String(order._id),
          paymentStatus: paymentResult.order?.paymentStatus || order.paymentStatus,
        };
      }

      if (paymentIntentId && !order.stripePaymentIntentId) {
        order.stripePaymentIntentId = paymentIntentId;
        await order.save();
      }
      return { handled: true, orderId: String(order._id), paymentStatus: order.paymentStatus };
    }

    case 'checkout.session.async_payment_succeeded':
    case 'payment_intent.succeeded': {
      const order = await findOrderForEventObject(obj, event.type);
      if (!order) return { handled: false, reason: 'ORDER_NOT_FOUND' };

      const paymentIntentId =
        event.type === 'payment_intent.succeeded'
          ? obj.id
          : typeof obj.payment_intent === 'string'
            ? obj.payment_intent
            : obj.payment_intent?.id;

      const paymentResult = await markOrderPaid(order, paymentIntentId);
      if (paymentResult.transitioned) {
        await sendOrderEmail(order._id, 'confirmed');
      }
      return {
        handled: true,
        orderId: String(order._id),
        paymentStatus: paymentResult.order?.paymentStatus || order.paymentStatus,
      };
    }

    case 'checkout.session.async_payment_failed':
    case 'payment_intent.payment_failed': {
      const order = await findOrderForEventObject(obj, event.type);
      if (!order) return { handled: false, reason: 'ORDER_NOT_FOUND' };

      const paymentIntentId =
        event.type === 'payment_intent.payment_failed'
          ? obj.id
          : typeof obj.payment_intent === 'string'
            ? obj.payment_intent
            : obj.payment_intent?.id;

      const failedOrder = await markOrderPaymentFailed(order, paymentIntentId);
      return {
        handled: true,
        orderId: String(order._id),
        paymentStatus: failedOrder?.paymentStatus || order.paymentStatus,
      };
    }

    default:
      return { handled: false, reason: 'UNHANDLED_EVENT_TYPE' };
  }
}
