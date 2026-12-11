import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../app.js';
import User from '../models/User.model.js';
import Order from '../models/Order.model.js';

let adminToken;
let customerToken;
const path = '/api/v1/admin/dashboard';

before(async () => {
  process.env.JWT_SECRET ||= 'dashboard-test-secret';
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017', {
    dbName: `koda_dashboard_${process.pid}`,
  });
  const password = 'ExamplePass1!';
  const admin = await User.create({ isVerified: true, username: 'Admin', email: 'admin@example.com', password, role: 'admin' });
  const customer = await User.create({ isVerified: true, username: 'Buyer', email: 'buyer@example.com', password });
  adminToken = await admin.generateToken();
  customerToken = await customer.generateToken();
});

after(async () => {
  if (mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

const dashboard = () => request(app).get(path).set('Authorization', `Bearer ${adminToken}`);

test('admin dashboard blocks guests and customers and returns empty order totals', async () => {
  await request(app).get(path).expect(401);
  await request(app).get(path).set('Authorization', `Bearer ${customerToken}`).expect(403);
  const { body: { data } } = await dashboard().expect(200);
  assert.deepEqual(data.revenue, { total: 0, currentMonth: 0, previousMonth: 0, growthPercent: null });
  assert.equal(data.orderCounts.pending, 0);
  assert.equal(data.totalCustomers, 1);
  assert.deepEqual(data.topProducts, []);
  assert.deepEqual(data.recentOrders, []);
  assert.equal(data.daily.length, 7);
  assert.ok(data.daily.every((row) => row.revenue === 0 && row.orderCount === 0));
});

test('dashboard counts all orders and recognizes only qualifying payments', async () => {
  const today = new Date();
  const [year, month] = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Gaza', year: 'numeric', month: '2-digit',
  }).format(today).split('-').map(Number);
  const lastMonth = new Date(Date.UTC(year, month - 2, 15, 12));
  const product = new mongoose.Types.ObjectId();
  const base = {
    createdAt: today, paidAt: today, paymentStatus: 'paid', status: 'confirmed',
    shippingAddress: { fullName: 'Buyer' },
    items: [{ product, title: 'Historical item', quantity: 2, lineTotal: 40 }],
  };
  await Order.collection.insertMany([
    { ...base, totalPrice: 60 },
    { ...base, totalPrice: 30, createdAt: lastMonth, paidAt: null },
    { ...base, totalPrice: 80, paymentStatus: 'pending', status: 'pending' },
    { ...base, totalPrice: 90, status: 'cancelled' },
  ]);
  const { body: { data } } = await dashboard().expect(200);
  assert.deepEqual(data.revenue, { total: 90, currentMonth: 60, previousMonth: 30, growthPercent: 100 });
  assert.equal(data.orderCounts.confirmed, 2);
  assert.equal(data.orderCounts.cancelled, 1);
  assert.equal(data.daily.at(-1).orderCount, 3);
  assert.equal(data.daily.at(-1).revenue, 60);
  assert.deepEqual(data.topProducts, [{ productId: String(product), title: 'Historical item', units: 4, revenue: 80 }]);
  assert.equal(data.recentOrders.length, 4);
  assert.equal(data.recentOrders[0].customerName, 'Buyer');
});
