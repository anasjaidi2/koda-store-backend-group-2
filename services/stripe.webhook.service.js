import Order from '../models/Order.model.js';

async function findOrderForEventObject(obj) {
  const orderId = obj?.metadata?.orderId;
  if (orderId) {
    const byId = await Order.findById(orderId);
    if (byId) return byId;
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
  if (!order) return null;

  if (order.paymentStatus === 'paid') {
    return order;
  }

  order.paymentStatus = 'paid';
  order.paidAt = order.paidAt || new Date();
  if (paymentIntentId) {
    order.stripePaymentIntentId = paymentIntentId;
  }
  if (order.status === 'pending') {
    order.status = 'confirmed';
  }

  await order.save();
  return order;
}

async function markOrderPaymentFailed(order, paymentIntentId) {
  if (!order) return null;

  if (order.paymentStatus === 'paid') {
    return order;
  }

  order.paymentStatus = 'failed';
  if (paymentIntentId && !order.stripePaymentIntentId) {
    order.stripePaymentIntentId = paymentIntentId;
  }

  await order.save();
  return order;
}

export async function handleStripeWebhookEvent(event) {
  const obj = event?.data?.object;
  if (!obj) return { handled: false, reason: 'MISSING_EVENT_OBJECT' };

  switch (event.type) {
    case 'checkout.session.completed': {
      const order = await findOrderForEventObject(obj);
      if (!order) return { handled: false, reason: 'ORDER_NOT_FOUND' };

      const paymentIntentId =
        typeof obj.payment_intent === 'string' ? obj.payment_intent : obj.payment_intent?.id;

      if (obj.payment_status === 'paid' || obj.payment_status === 'no_payment_required') {
        await markOrderPaid(order, paymentIntentId);
        return { handled: true, orderId: String(order._id), paymentStatus: order.paymentStatus };
      }

      if (paymentIntentId && !order.stripePaymentIntentId) {
        order.stripePaymentIntentId = paymentIntentId;
        await order.save();
      }
      return { handled: true, orderId: String(order._id), paymentStatus: order.paymentStatus };
    }

    case 'checkout.session.async_payment_succeeded':
    case 'payment_intent.succeeded': {
      const order = await findOrderForEventObject(obj);
      if (!order) return { handled: false, reason: 'ORDER_NOT_FOUND' };

      const paymentIntentId =
        event.type === 'payment_intent.succeeded'
          ? obj.id
          : typeof obj.payment_intent === 'string'
            ? obj.payment_intent
            : obj.payment_intent?.id;

      await markOrderPaid(order, paymentIntentId);
      return { handled: true, orderId: String(order._id), paymentStatus: order.paymentStatus };
    }

    case 'checkout.session.async_payment_failed':
    case 'payment_intent.payment_failed': {
      const order = await findOrderForEventObject(obj);
      if (!order) return { handled: false, reason: 'ORDER_NOT_FOUND' };

      const paymentIntentId =
        event.type === 'payment_intent.payment_failed'
          ? obj.id
          : typeof obj.payment_intent === 'string'
            ? obj.payment_intent
            : obj.payment_intent?.id;

      await markOrderPaymentFailed(order, paymentIntentId);
      return { handled: true, orderId: String(order._id), paymentStatus: order.paymentStatus };
    }

    default:
      return { handled: false, reason: 'UNHANDLED_EVENT_TYPE' };
  }
}
