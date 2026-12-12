import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import app from '../app.js';
import Cart from '../models/Cart.model.js';
import Category from '../models/Category.js';
import Order from '../models/Order.model.js';
import Product from '../models/Product.js';
import User from '../models/User.model.js';
import { getStripeClient } from '../services/stripe.service.js';
import { transporter } from '../utils/sendEmail.js';

const stripeCheckoutPath = '/api/v1/orders/checkout/stripe';
const webhookPath = '/api/v1/orders/webhook/stripe';
const cartPath = '/api/v1/cart';
const shippingAddress = { fullName: 'Buyer', phone: '123456', city: 'Gaza', street: 'Test street' };
const webhookSecret = 'whsec_test_secret_key';
let category;
let replSet;

function createStripeSignature(payloadString, secret = webhookSecret) {
  const timestamp = Math.floor(Date.now() / 1000);
  const signedPayload = `${timestamp}.${payloadString}`;
  const signature = crypto
    .createHmac('sha256', secret)
    .update(signedPayload, 'utf8')
    .digest('hex');
  return `t=${timestamp},v1=${signature}`;
}

before(async () => {
  process.env.JWT_SECRET ||= 'stripe-checkout-test-secret';
  process.env.STRIPE_SECRET_KEY ||= 'sk_test_dummy_key_for_tests';
  process.env.STRIPE_WEBHOOK_SECRET = webhookSecret;

  let uri = process.env.MONGO_URI;
  if (!uri) {
    replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
    uri = replSet.getUri();
  }

  await mongoose.connect(uri, { dbName: `koda_stripe_checkout_${process.pid}` });
  category = await Category.create({ name: 'Stripe Checkout Test' });
});

after(async () => {
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
  if (replSet) {
    await replSet.stop();
  }
});

const fixture = async (name) => {
  const user = await User.create({ isVerified: true, username: name, email: `${name}@example.com`, password: 'Password123!' });
  const token = `Bearer ${await user.generateToken()}`;
  const product = await Product.create({
    name,
    price: 100,
    stock: 10,
    description: 'Test product description',
    shortDescription: 'Test short desc',
    category: category._id,
    images: [{ public_id: 'test-image', url: 'https://example.com/image.jpg' }],
    createdBy: user._id,
  });
  const api = request(app);
  const add = () => api.post(`${cartPath}/items`).set('Authorization', token)
    .send({ productId: String(product._id), quantity: 1 });
  const checkout = (body = { shippingAddress }) => api.post(stripeCheckoutPath).set('Authorization', token).send(body);
  return { user, token, product, api, add, checkout };
};

test('stripe checkout creates a pending order and checkout session, and webhook marks it paid idempotently', async (t) => {
  let sentCount = 0;
  t.mock.method(transporter, 'sendMail', async () => {
    sentCount += 1;
    return { messageId: 'stripe-test' };
  });
  const { user, token, api, add, checkout } = await fixture('stripebuyer');
  await api.post(stripeCheckoutPath).send({ shippingAddress }).expect(401);
  await checkout().expect(400);

  await add().expect(200);
  const { body: { cart } } = await api.post(`${cartPath}/coupon`).set('Authorization', token)
    .send({ code: 'SAVE10' }).expect(200);

  const stripe = getStripeClient();
  t.mock.method(stripe.checkout.sessions, 'create', async () => ({
    id: 'cs_test_session_123',
    object: 'checkout.session',
    url: 'https://checkout.stripe.com/pay/cs_test_session_123',
    metadata: {},
  }));

  const { body: checkoutRes } = await checkout({
    shippingAddress,
    adminNote: 'Ignored note',
    customerNote: 'Stripe note',
  }).expect(201);

  assert.equal(checkoutRes.data.checkoutSessionId, 'cs_test_session_123');
  assert.equal(checkoutRes.data.checkoutUrl, 'https://checkout.stripe.com/pay/cs_test_session_123');
  assert.equal(checkoutRes.data.order.paymentMethod, 'stripe');
  assert.equal(checkoutRes.data.order.paymentStatus, 'pending');
  assert.equal(checkoutRes.data.order.status, 'pending');
  assert.equal(checkoutRes.data.order.totalPrice, cart.total);
  assert.equal(checkoutRes.data.order.adminNote, undefined);

  const storedCart = await Cart.findOne({ user: user._id });
  assert.equal(storedCart.items.length, 0);

  const eventPayload = JSON.stringify({
    id: 'evt_test_1',
    type: 'checkout.session.completed',
    data: {
      object: {
        id: 'cs_test_session_123',
        payment_status: 'paid',
        payment_intent: 'pi_test_123',
        metadata: {
          orderId: String(checkoutRes.data.order._id),
          userId: String(user._id),
        },
      },
    },
  });

  await request(app)
    .post(webhookPath)
    .set('Content-Type', 'application/json')
    .send(eventPayload)
    .expect(400);

  await request(app)
    .post(webhookPath)
    .set('Content-Type', 'application/json')
    .set('stripe-signature', 't=123,v1=invalid')
    .send(eventPayload)
    .expect(400);

  const validSig = createStripeSignature(eventPayload);
  await request(app)
    .post(webhookPath)
    .set('Content-Type', 'application/json')
    .set('stripe-signature', validSig)
    .send(eventPayload)
    .expect(200);

  const paidOrder = await Order.findById(checkoutRes.data.order._id);
  assert.equal(paidOrder.paymentStatus, 'paid');
  assert.equal(paidOrder.status, 'confirmed');
  assert.equal(paidOrder.stripePaymentIntentId, 'pi_test_123');
  assert.equal(sentCount, 1);

  // Idempotent replay of the same webhook event
  await request(app)
    .post(webhookPath)
    .set('Content-Type', 'application/json')
    .set('stripe-signature', validSig)
    .send(eventPayload)
    .expect(200);
  assert.equal(sentCount, 1);
});


