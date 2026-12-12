import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import Order from '../models/Order.model.js';
import { transporter } from '../utils/sendEmail.js';
import { escapeHtml, renderOrderEmail } from '../utils/orderEmailTemplates.js';
import { sendOrderEmail } from '../services/orderEmail.service.js';
import { handleStripeWebhookEvent } from '../services/stripe.webhook.service.js';

const orderFixture = () => ({
  _id: new mongoose.Types.ObjectId(),
  user: {
    _id: new mongoose.Types.ObjectId(),
    username: '<Customer>',
    email: 'customer@example.com',
  },
  items: [{
    title: '<Special "Hoodie">',
    quantity: 2,
    price: 50,
    lineTotal: 100,
  }],
  shippingAddress: {
    fullName: '<Buyer>',
    phone: '123',
    city: 'Gaza',
    street: '<Main & 1>',
    postalCode: '',
    country: 'Palestine',
  },
  subtotal: 100,
  shippingFee: 50,
  tax: 14,
  discounts: 10,
  totalPrice: 154,
  paymentStatus: 'pending',
  status: 'pending',
});

test('order email templates escape dynamic text and include order details', () => {
  assert.equal(escapeHtml('<Buyer> & "name"'), '&lt;Buyer&gt; &amp; &quot;name&quot;');

  const order = orderFixture();
  const rendered = renderOrderEmail(order, 'cash_created');

  assert.equal(rendered.subject.includes(String(order._id)), true);
  assert.equal(rendered.html.includes('&lt;Special &quot;Hoodie&quot;&gt;'), true);
  assert.equal(rendered.html.includes('&lt;Main &amp; 1&gt;'), true);
  assert.equal(rendered.html.includes('pending administrator confirmation'), true);
  assert.equal(rendered.html.includes('154.00'), true);
});

test('order email service resolves recipient and catches SMTP failure', async (t) => {
  const order = orderFixture();
  let sent;

  t.mock.method(Order, 'findById', () => {
    const chain = {
      populate: () => chain,
      lean: async () => order,
      then: (resolve, reject) => Promise.resolve(order).then(resolve, reject),
    };
    return chain;
  });

  t.mock.method(transporter, 'sendMail', async (options) => {
    sent = options;
    throw new Error('SMTP unavailable');
  });

  const result = await sendOrderEmail(order._id, 'confirmed');

  assert.equal(result.sent, false);
  assert.equal(result.reason, 'SMTP_ERROR');
  assert.equal(sent.to, 'customer@example.com');
});

test('order email service sends to the resolved customer email', async (t) => {
  const order = orderFixture();
  let sent;

  t.mock.method(Order, 'findById', () => {
    const chain = {
      populate: () => chain,
      lean: async () => order,
      then: (resolve, reject) => Promise.resolve(order).then(resolve, reject),
    };
    return chain;
  });

  t.mock.method(transporter, 'sendMail', async (options) => {
    sent = options;
    return { messageId: 'test-message-id' };
  });

  const result = await sendOrderEmail(order._id, 'shipped');

  assert.equal(result.sent, true);
  assert.equal(sent.to, 'customer@example.com');
  assert.equal(sent.subject.includes(String(order._id)), true);
  assert.equal(sent.html.includes('&lt;Special &quot;Hoodie&quot;&gt;'), true);
});

test('concurrent successful Stripe events send one confirmation email', async (t) => {
  const order = orderFixture();
  let winsRemaining = 1;
  let sentCount = 0;

  t.mock.method(Order, 'findById', () => {
    const chain = {
      populate: () => chain,
      lean: async () => order,
      then: (resolve, reject) => Promise.resolve(order).then(resolve, reject),
    };
    return chain;
  });

  t.mock.method(Order, 'findOneAndUpdate', async () => {
    if (winsRemaining === 0) return null;
    winsRemaining -= 1;
    return { ...order, paymentStatus: 'paid', status: 'confirmed' };
  });

  t.mock.method(transporter, 'sendMail', async () => {
    sentCount += 1;
    return { messageId: 'stripe-confirmation' };
  });

  const event = {
    type: 'checkout.session.completed',
    data: {
      object: {
        id: 'cs_test',
        payment_status: 'paid',
        payment_intent: 'pi_test',
        metadata: { orderId: String(order._id) },
      },
    },
  };

  const [first, second] = await Promise.all([
    handleStripeWebhookEvent(event),
    handleStripeWebhookEvent(event),
  ]);

  assert.equal(first.handled, true);
  assert.equal(second.handled, true);
  assert.equal(sentCount, 1);
});

test('unpaid and failed Stripe events do not send confirmation email', async (t) => {
  const order = orderFixture();
  order.save = async () => order;
  let sentCount = 0;

  t.mock.method(transporter, 'sendMail', async () => {
    sentCount += 1;
    return { messageId: 'unexpected' };
  });

  t.mock.method(Order, 'findById', () => {
    const chain = {
      populate: () => chain,
      lean: async () => order,
      then: (resolve, reject) => Promise.resolve(order).then(resolve, reject),
    };
    return chain;
  });

  t.mock.method(Order, 'findOneAndUpdate', async () => ({
    ...order,
    paymentStatus: 'failed',
  }));

  await handleStripeWebhookEvent({
    type: 'checkout.session.completed',
    data: {
      object: {
        id: 'cs_unpaid',
        payment_status: 'unpaid',
        payment_intent: 'pi_unpaid',
        metadata: { orderId: String(order._id) },
      },
    },
  });

  await handleStripeWebhookEvent({
    type: 'payment_intent.payment_failed',
    data: {
      object: { id: 'pi_failed', metadata: { orderId: String(order._id) } },
    },
  });

  assert.equal(sentCount, 0);
});

test('cancelled order receiving a late Stripe success stays cancelled and sends no email', async (t) => {
  const order = {
    ...orderFixture(),
    status: 'cancelled',
    paymentStatus: 'pending',
  };
  let sentCount = 0;

  t.mock.method(Order, 'findById', () => {
    const chain = {
      populate: () => chain,
      lean: async () => order,
      then: (resolve, reject) => Promise.resolve(order).then(resolve, reject),
    };
    return chain;
  });

  t.mock.method(Order, 'findOneAndUpdate', async (filter) => {
    assert.deepEqual(filter.status, {
      $in: ['confirmed', 'processing', 'shipped', 'delivered', 'returned'],
    });
    return null;
  });

  t.mock.method(transporter, 'sendMail', async () => {
    sentCount += 1;
    return { messageId: 'unexpected' };
  });

  const result = await handleStripeWebhookEvent({
    type: 'checkout.session.completed',
    data: {
      object: {
        id: 'cs_cancelled',
        payment_status: 'paid',
        payment_intent: 'pi_cancelled',
        metadata: { orderId: String(order._id) },
      },
    },
  });

  assert.equal(result.handled, true);
  assert.equal(order.status, 'cancelled');
  assert.equal(order.paymentStatus, 'pending');
  assert.equal(sentCount, 0);
});

test('Stripe failure racing successful payment cannot revert paid to failed', async (t) => {
  const order = orderFixture();
  let persistedPaymentStatus = 'pending';
  let sentCount = 0;

  t.mock.method(Order, 'findById', () => {
    const chain = {
      populate: () => chain,
      lean: async () => order,
      then: (resolve, reject) => Promise.resolve(order).then(resolve, reject),
    };
    return chain;
  });

  t.mock.method(Order, 'findOneAndUpdate', async (filter, update) => {
    if (update.$set.paymentStatus === 'paid') {
      if (persistedPaymentStatus === 'paid') return null;
      persistedPaymentStatus = 'paid';
      return { ...order, paymentStatus: 'paid', status: 'confirmed' };
    }

    if (update.$set.paymentStatus === 'failed') {
      if (persistedPaymentStatus === 'paid') return null;
      persistedPaymentStatus = 'failed';
      return { ...order, paymentStatus: 'failed' };
    }

    return null;
  });

  t.mock.method(transporter, 'sendMail', async () => {
    sentCount += 1;
    return { messageId: 'stripe-race' };
  });

  const successEvent = {
    type: 'payment_intent.succeeded',
    data: { object: { id: 'pi_race', metadata: { orderId: String(order._id) } } },
  };
  const failureEvent = {
    type: 'payment_intent.payment_failed',
    data: { object: { id: 'pi_race', metadata: { orderId: String(order._id) } } },
  };

  await handleStripeWebhookEvent(successEvent);
  await handleStripeWebhookEvent(failureEvent);

  assert.equal(persistedPaymentStatus, 'paid');
  assert.equal(sentCount, 1);
});

test('PaymentIntent-only success lookup finds the order and sends confirmation', async (t) => {
  const order = orderFixture();
  order.stripePaymentIntentId = 'pi_only';
  let lookupCount = 0;
  let sentCount = 0;

  t.mock.method(Order, 'findOne', async (filter) => {
    lookupCount += 1;
    assert.deepEqual(filter, { stripePaymentIntentId: 'pi_only' });
    return order;
  });

  t.mock.method(Order, 'findById', () => {
    const chain = {
      populate: () => chain,
      lean: async () => order,
      then: (resolve, reject) => Promise.resolve(order).then(resolve, reject),
    };
    return chain;
  });

  t.mock.method(Order, 'findOneAndUpdate', async (filter, update) => {
    assert.deepEqual(filter, {
      _id: order._id,
      paymentStatus: { $ne: 'paid' },
      status: 'pending',
    });
    assert.equal(update.$set.paymentStatus, 'paid');
    return { ...order, paymentStatus: 'paid', status: 'confirmed' };
  });

  t.mock.method(transporter, 'sendMail', async () => {
    sentCount += 1;
    return { messageId: 'payment-intent-only' };
  });

  const result = await handleStripeWebhookEvent({
    type: 'payment_intent.succeeded',
    data: { object: { id: 'pi_only', object: 'payment_intent' } },
  });

  assert.equal(lookupCount, 1);
  assert.equal(result.handled, true);
  assert.equal(result.orderId, String(order._id));
  assert.equal(result.paymentStatus, 'paid');
  assert.equal(sentCount, 1);
});

test('payment failure reports failed when its atomic update succeeds', async (t) => {
  const order = orderFixture();
  let updateCount = 0;

  t.mock.method(Order, 'findOne', async (filter) => {
    assert.deepEqual(filter, { stripePaymentIntentId: 'pi_failed' });
    return order;
  });

  t.mock.method(Order, 'findOneAndUpdate', async (filter, update) => {
    updateCount += 1;
    assert.deepEqual(filter, {
      _id: order._id,
      paymentStatus: { $ne: 'paid' },
    });
    assert.equal(update.$set.paymentStatus, 'failed');
    return { ...order, paymentStatus: 'failed' };
  });

  const result = await handleStripeWebhookEvent({
    type: 'payment_intent.payment_failed',
    data: { object: { id: 'pi_failed', object: 'payment_intent' } },
  });

  assert.equal(updateCount, 1);
  assert.equal(result.paymentStatus, 'failed');
});

test('failure event for an already-paid order reports paid without updating it', async (t) => {
  const order = { ...orderFixture(), paymentStatus: 'paid' };
  let updateCount = 0;

  t.mock.method(Order, 'findOne', async () => order);
  t.mock.method(Order, 'findOneAndUpdate', async () => {
    updateCount += 1;
    return null;
  });

  const result = await handleStripeWebhookEvent({
    type: 'payment_intent.payment_failed',
    data: { object: { id: 'pi_already_paid', object: 'payment_intent' } },
  });

  assert.equal(result.paymentStatus, 'paid');
  assert.equal(updateCount, 0);
});

test('failure webhook reports persisted paid state when its conditional update loses a race', async (t) => {
  const staleOrder = orderFixture();
  const persistedOrder = { ...staleOrder, paymentStatus: 'paid', status: 'confirmed' };
  let findByIdCount = 0;

  t.mock.method(Order, 'findOne', async () => staleOrder);
  t.mock.method(Order, 'findOneAndUpdate', async (filter) => {
    assert.deepEqual(filter, {
      _id: staleOrder._id,
      paymentStatus: { $ne: 'paid' },
    });
    return null;
  });
  t.mock.method(Order, 'findById', async (id) => {
    findByIdCount += 1;
    assert.equal(String(id), String(staleOrder._id));
    return persistedOrder;
  });

  const result = await handleStripeWebhookEvent({
    type: 'payment_intent.payment_failed',
    data: { object: { id: 'pi_race_response', object: 'payment_intent' } },
  });

  assert.equal(findByIdCount, 1);
  assert.equal(result.paymentStatus, 'paid');
});
