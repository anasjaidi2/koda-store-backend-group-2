import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../app.js';
import User from '../models/User.model.js';
import Order from '../models/Order.model.js';
import Cart from '../models/Cart.model.js';
import Wishlist from '../models/Wishlist.model.js';
import Product from '../models/Product.js';
import { transporter } from '../utils/sendEmail.js';

const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017';
const password = 'ExamplePass1!';
let admin;
let customer;
let adminToken;
let customerToken;

before(async () => {
  process.env.JWT_SECRET ||= 'admin-management-test-secret';
  await mongoose.connect(uri, { dbName: `koda_admin_management_${process.pid}`, serverSelectionTimeoutMS: 5000 });
  await User.init();
  admin = await User.create({ isVerified: true, username: 'Admin', email: 'admin@example.com', password, role: 'admin' });
  customer = await User.create({ isVerified: true, username: 'Customer', email: 'customer@example.com', password });
  adminToken = await admin.generateToken();
  customerToken = await customer.generateToken();
});

after(async () => {
  if (mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

const api = () => request(app);
const adminApi = (method, path) => api()[method](`/api/v1/admin/${path}`)
  .set('Authorization', `Bearer ${adminToken}`);

test('admin APIs enforce guest and customer access restrictions', async () => {
  for (const path of ['users', 'orders']) {
    await api().get(`/api/v1/admin/${path}`).expect(401);
    await api().get(`/api/v1/admin/${path}`)
      .set('Authorization', `Bearer ${customerToken}`).expect(403);
  }
});

test('admin manages users, validates roles, and never returns credentials', async () => {
  const payload = { username: 'Literal [Name]', email: 'new@example.com', password, tokens: ['injected'] };
  const created = await adminApi('post', 'users').send(payload).expect(201);
  const { _id: id } = created.body.data;
  assert.equal(created.body.data.role, 'customer');
  assert.equal(created.body.data.password, undefined);
  assert.equal(created.body.data.tokens, undefined);
  assert.deepEqual((await User.findById(id)).tokens, []);
  assert.ok(await (await User.findById(id).select('+password')).comparePassword(password));
  await adminApi('post', 'users').send(payload).expect(409);
  const found = await adminApi('get', 'users?search=%5BName%5D&role=customer').expect(200);
  assert.equal(found.body.meta.total, 1);
  assert.equal(found.body.data[0]._id, id);
  await adminApi('patch', `users/${id}`).send({ role: 'owner' }).expect(422);
  const changed = await adminApi('patch', `users/${id}`).send({ role: 'admin' }).expect(200);
  assert.equal(changed.body.data.role, 'admin');
  await adminApi('get', `users/${id}`).expect(200);
  await adminApi('delete', `users/${id}`).expect(204);
  await adminApi('get', `users/${id}`).expect(404);
});

test('admin orders combine filters and preserve snapshots for deleted products', async () => {
  const item = {
    product: new mongoose.Types.ObjectId(), title: 'Historic item', price: 20, quantity: 1, lineTotal: 20,
  };
  const data = {
    user: customer._id, items: [item], subtotal: 20, paymentMethod: 'cash',
    shippingAddress: { fullName: 'Customer Snapshot', phone: '123', city: 'Gaza', street: 'Street' },
  };
  const expected = await Order.create({ ...data, createdAt: new Date('2026-12-04T12:00Z') });
  await Order.create({ ...data, createdAt: new Date('2026-12-05T12:00Z') });
  await Order.create({ ...data, paymentMethod: 'stripe', createdAt: new Date('2026-12-04T12:00Z') });

  const result = await adminApi('get', 'orders?search=customer%40example.com&status=pending&paymentMethod=cash&paymentStatus=pending&from=2026-12-04&to=2026-12-06&sort=oldest&limit=1')
    .expect(200);
  assert.equal(result.body.meta.total, 2);
  assert.equal(result.body.data[0]._id, String(expected._id));

  const { body } = await adminApi('get', `orders/${expected._id}`).expect(200);
  assert.equal(body.data.user.email, customer.email);
  assert.equal(body.data.user.tokens, undefined);
  assert.equal(body.data.items[0].title, item.title);
  assert.equal(body.data.items[0].product, String(item.product));
  await adminApi('get', 'orders?from=2026-12-06&to=2026-12-04').expect(422);
});

test('order status updates enforce transitions and preserve internal notes', async (t) => {
  let sentCount = 0;
  t.mock.method(transporter, 'sendMail', async () => {
    sentCount += 1;
    return { messageId: 'status-test' };
  });
  const order = await Order.findOne({ user: customer._id, status: 'pending' });
  const path = `orders/${order._id}/status`;
  await api().patch(`/api/v1/admin/${path}`)
    .set('Authorization', `Bearer ${customerToken}`).send({ status: 'confirmed' }).expect(403);
  await adminApi('patch', path).send({ status: 'delivered' }).expect(409);
  const confirmed = await adminApi('patch', path)
    .send({ status: 'confirmed', adminNote: 'Ready for pickup' }).expect(200);
  assert.equal(confirmed.body.data.status, 'confirmed');
  assert.equal(confirmed.body.data.adminNote, 'Ready for pickup');
  assert.equal(sentCount, 1);
  const notesOnly = await adminApi('patch', path).send({ adminNote: '' }).expect(200);
  assert.equal(notesOnly.body.data.status, 'confirmed');
  assert.equal(notesOnly.body.data.adminNote, '');
  const sameStatusWithNote = await adminApi('patch', path)
    .send({ status: 'confirmed', adminNote: 'Still confirmed' }).expect(200);
  assert.equal(sameStatusWithNote.body.data.status, 'confirmed');
  assert.equal(sentCount, 1);
});

test('concurrent admin cancellations restore stock once', async (t) => {
  let sentCount = 0;
  t.mock.method(transporter, 'sendMail', async () => {
    sentCount += 1;
    return { messageId: 'admin-cancel-test' };
  });
  const topology = await mongoose.connection.db.admin().command({ hello: 1 });
  if (!topology.setName) return t.skip('Cancellation transactions require a MongoDB replica set');

  const Product = mongoose.model('Product');
  const productId = new mongoose.Types.ObjectId();
  await Product.collection.insertOne({ _id: productId, stock: 4 });
  const order = await Order.create({
    user: customer._id,
    items: [{ product: productId, title: 'Reserved item', price: 10, quantity: 2, lineTotal: 20 }],
    subtotal: 20,
    paymentMethod: 'cash',
    shippingAddress: { fullName: 'Customer', phone: '123', city: 'Gaza', street: 'Street' },
  });
  const path = `orders/${order._id}/status`;
  const requests = await Promise.all([
    adminApi('patch', path).send({ status: 'cancelled' }),
    adminApi('patch', path).send({ status: 'cancelled' }),
  ]);
  assert.ok(requests.every(({ status }) => [200, 409].includes(status)));
  assert.ok(requests.some(({ status }) => status === 200));
  assert.equal(sentCount, 1);
  assert.equal((await Product.findById(productId)).stock, 6);
  assert.equal((await Order.findById(order._id)).status, 'cancelled');
  await adminApi('patch', path).send({ status: 'cancelled' }).expect(200);
  assert.equal(sentCount, 1);
  assert.equal((await Product.findById(productId)).stock, 6);
});

test('admin cart and wishlist APIs enforce access restrictions', async () => {
  const paths = [
    'carts',
    'wishlists',
    'wishlists/top-products',
  ];

  for (const path of paths) {
    await api().get(`/api/v1/admin/${path}`).expect(401);

    await api().get(`/api/v1/admin/${path}`)
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(403);
  }
});

test('admin lists active carts with populated user and product details', async () => {
  const productId = new mongoose.Types.ObjectId();
  await Product.collection.insertOne({
    _id: productId,
    name: 'Admin Cart Product',
    slug: 'admin-cart-product',
    price: 150,
    discountPrice: 0,
    images: [],
    isActive: true,
  });
  await Cart.create({
    user: customer._id,
    items: [{
      product: productId,
      name: 'Admin Cart Product',
      image: 'https://example.com/cart.jpg',
      price: 150,
      quantity: 2,
    }],
  });

  // Empty cart should not appear in active carts.
  await Cart.create({
    user: admin._id,
    items: [],
  });

  const response = await adminApi('get', 'carts?page=1&limit=10')
    .expect(200);

  assert.equal(response.body.meta.total, 1);
  assert.equal(response.body.data.length, 1);

  const cart = response.body.data[0];

  assert.equal(cart.user._id, String(customer._id));
  assert.equal(cart.user.email, customer.email);
  assert.equal(cart.user.tokens, undefined);

  assert.equal(cart.items.length, 1);
  assert.equal(cart.items[0].product._id, String(productId));
  assert.equal(cart.items[0].product.name, 'Admin Cart Product');
  assert.equal(cart.items[0].quantity, 2);
});

test('admin lists wishlists with pagination and populated details', async (t) => {
  const secondCustomer = await User.create({
    isVerified: true,
    username: 'Second Customer',
    email: 'second-customer@example.com',
    password,
  });
  t.after(() => Wishlist.deleteMany({ user: { $in: [customer._id, secondCustomer._id] } }));

  const productId = new mongoose.Types.ObjectId();

  await Product.collection.insertOne({
  _id: productId,
  name: 'Admin Wishlist Product',
  slug: 'admin-wishlist-product',
  price: 200,
  discountPrice: 0,
  images: [],
  isActive: true,
});
  await Wishlist.create({
    user: customer._id,
    products: [productId],
  });

  await Wishlist.create({
    user: secondCustomer._id,
    products: [productId],
  });

  const firstPage = await adminApi('get', 'wishlists?page=1&limit=1')
    .expect(200);

  assert.equal(firstPage.body.meta.total, 2);
  assert.equal(firstPage.body.meta.page, 1);
  assert.equal(firstPage.body.meta.limit, 1);
  assert.equal(firstPage.body.meta.totalPages, 2);
  assert.equal(firstPage.body.data.length, 1);

  const wishlist = firstPage.body.data[0];

  assert.ok(wishlist.user.email);
  assert.equal(wishlist.user.tokens, undefined);
  assert.equal(wishlist.products.length, 1);
  assert.equal(wishlist.products[0].name, 'Admin Wishlist Product');

  const secondPage = await adminApi('get', 'wishlists?page=2&limit=1')
    .expect(200);

  assert.equal(secondPage.body.data.length, 1);
});

test('admin gets the top 10 most wishlisted products', async () => {
  const secondCustomer = await User.create({
    isVerified: true,
    username: 'Top Wishlist Customer',
    email: 'top-wishlist@example.com',
    password,
  });

  const productIds = Array.from(
    { length: 11 },
    () => new mongoose.Types.ObjectId()
  );

  await Product.collection.insertMany(
  productIds.map((id, index) => ({
    _id: id,
    name: `Top Wishlist Product ${index + 1}`,
    slug: `top-wishlist-product-${index + 1}`,
    price: 100 + index,
    discountPrice: 0,
    images: [],
    isActive: true,
  }))
);

  await Wishlist.create({
    user: customer._id,
    products: productIds,
  });

  await Wishlist.create({
    user: secondCustomer._id,
    products: [productIds[0]],
  });

  const response = await adminApi('get', 'wishlists/top-products')
    .expect(200);

  const products = response.body.data;

  assert.equal(products.length, 10);

  assert.equal(products[0].product._id, String(productIds[0]));
  assert.equal(products[0].wishlistCount, 2);

  for (const item of products.slice(1)) {
    assert.equal(item.wishlistCount, 1);
  }
});
