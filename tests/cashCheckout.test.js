import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../app.js';
import Cart from '../models/Cart.model.js';
import Category from '../models/Category.js';
import Order from '../models/Order.model.js';
import Product from '../models/Product.js';
import User from '../models/User.model.js';
import { transporter } from '../utils/sendEmail.js';

const checkoutPath = '/api/v1/orders/checkout/cash';
const cartPath = '/api/v1/cart';
const shippingAddress = { fullName: 'Buyer', phone: '123456', city: 'Gaza', street: 'Test street' };
let category;

before(async () => {
  process.env.JWT_SECRET ||= 'cash-checkout-test-secret';
  await mongoose.connect(process.env.MONGO_URI, { dbName: `koda_cash_checkout_${process.pid}` });
  category = await Category.create({ name: 'Checkout Test' });
});

after(async () => {
  if (mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

const fixture = async (name) => {
  const user = await User.create({ isVerified: true, username: name, email: `${name}@example.com`, password: 'Password123!' });
  const token = `Bearer ${await user.generateToken()}`;
  const product = await Product.create({
    name, shortDescription: 'Sample', description: 'Sample product', price: 100, discountPrice: 80,
    stock: 1, category: category._id, images: [{ public_id: 'test-image', url: 'https://example.com/image.jpg' }],
    createdBy: user._id,
  });
  const api = request(app);
  const add = () => api.post(`${cartPath}/items`).set('Authorization', token)
    .send({ productId: String(product._id), quantity: 1 });
  const checkout = (body = { shippingAddress }) => api.post(checkoutPath).set('Authorization', token).send(body);
  return { user, token, product, api, add, checkout };
};

test('cash checkout honors the last reservation and the cart discount and ignores admin fields', async (t) => {
  let sentCount = 0;
  t.mock.method(transporter, 'sendMail', async () => {
    sentCount += 1;
    return { messageId: 'cash-test' };
  });
  const { user, token, product, api, add, checkout } = await fixture('discounted');
  await api.post(checkoutPath).send({ shippingAddress }).expect(401);
  await checkout().expect(400);
  await add().expect(200);
  const { body: { cart } } = await api.post(`${cartPath}/coupon`).set('Authorization', token)
    .send({ code: 'SAVE10' }).expect(200);
  assert.equal(cart.total, 133.2);
  assert.equal((await Product.findById(product._id)).stock, 0);

  await checkout({ shippingAddress: { ...shippingAddress, street: ' ' } }).expect(422);
  const { body: { data } } = await checkout({
    shippingAddress, adminNote: 'Customer cannot set this', customerNote: 'Call first',
  }).expect(201);
  assert.equal(sentCount, 1);
  assert.equal(data.totalPrice, cart.total);
  assert.equal(data.items[0].price, 80);
  assert.equal(data.discounts, 8);
  assert.equal(data.customerNote, 'Call first');
  assert.equal(data.adminNote, undefined);
  assert.equal((await Order.findById(data._id)).adminNote, '');
  assert.equal((await Product.findById(product._id)).stock, 0);
  const storedCart = await Cart.findOne({ user: user._id });
  assert.equal(storedCart.items.length, 0);
  assert.equal(storedCart.coupon.code, undefined);

  const admin = await User.create({
    isVerified: true,
    username: 'Dashboard Admin', email: 'dashboard@example.com', password: 'Password123!', role: 'admin',
  });
  const dashboardToken = await admin.generateToken();
  const { body: { data: dashboard } } = await api.get('/api/v1/admin/dashboard')
    .set('Authorization', `Bearer ${dashboardToken}`).expect(200);
  assert.equal(dashboard.orderCounts.pending, 1);
  assert.equal(dashboard.recentOrders[0]._id, data._id);
  assert.equal(dashboard.revenue.total, 0);
});

test('concurrent cash requests create one order for a reserved cart', async (t) => {
  let sentCount = 0;
  t.mock.method(transporter, 'sendMail', async () => {
    sentCount += 1;
    return { messageId: 'cash-concurrent-test' };
  });
  const { user, product, add, checkout } = await fixture('concurrent');
  await add().expect(200);
  const results = await Promise.all([checkout(), checkout()]);
  assert.deepEqual(results.map((res) => res.status).sort(), [201, 400]);
  assert.equal(sentCount, 1);
  assert.equal(await Order.countDocuments({ user: user._id }), 1);
  assert.equal((await Product.findById(product._id)).stock, 0);
});

test('a failed cart save rolls back the new order and preserves the reservation', async (t) => {
  const { user, product, add, checkout } = await fixture('rollback');
  await add().expect(200);
  t.mock.method(Cart.prototype, 'save', async () => { throw new Error('Cart save failed'); });

  await checkout().expect(500);
  assert.equal(await Order.countDocuments({ user: user._id }), 0);
  assert.equal((await Cart.findOne({ user: user._id })).items.length, 1);
  assert.equal((await Product.findById(product._id)).stock, 0);
});
