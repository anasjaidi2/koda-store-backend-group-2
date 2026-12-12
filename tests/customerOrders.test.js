import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import app from '../app.js';
import User from '../models/User.model.js';
import Category from '../models/Category.js';
import Product from '../models/Product.js';
import Order from '../models/Order.model.js';
import { transporter } from '../utils/sendEmail.js';

const custAEmail = 'cust_orders_a@gmail.com';
const custBEmail = 'cust_orders_b@gmail.com';

let replSet;

test.before(async () => {
  let uri = process.env.MONGO_URI;
  if (!uri) {
    replSet = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
    uri = replSet.getUri();
  }
  await mongoose.connect(uri, { dbName: `koda_customer_orders_${process.pid}` });
});

test.after(async () => {
  if (mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  if (replSet) {
    await replSet.stop();
  }
});

test('Customer order history, ownership check, snapshot preservation, and single stock restore on cancel', async (t) => {
  let sentCount = 0;
  t.mock.method(transporter, 'sendMail', async () => {
    sentCount += 1;
    return { messageId: 'customer-cancel-test' };
  });
  const server = http.createServer(app).listen(0);
  const baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;

  try {
    const userA = await User.create({
      isVerified: true,
      username: 'Customer A',
      email: custAEmail,
      password: 'Password123!',
      role: 'customer'
    });

    const userB = await User.create({
      isVerified: true,
      username: 'Customer B',
      email: custBEmail,
      password: 'Password123!',
      role: 'customer'
    });

    const category = await Category.create({
      name: 'Test Orders Cat',
      slug: 'test-orders-cat'
    });

    const product = await Product.create({
      name: 'Snapshot Test Product',
      shortDescription: 'Short desc',
      description: 'Full desc',
      price: 300,
      stock: 7,
      images: [{ public_id: 'snap_img_1', url: 'https://example.com/snap1.jpg' }],
      category: category._id,
      createdBy: userA._id
    });

    const orderA = await Order.create({
      user: userA._id,
      items: [
        {
          product: product._id,
          title: 'Original Snapshot Title',
          image: 'https://example.com/snap1.jpg',
          price: 300,
          quantity: 3,
          lineTotal: 900
        }
      ],
      shippingAddress: {
        fullName: 'Customer A Snapshot',
        phone: '01099900011',
        city: 'Cairo',
        street: '10 Tahrir St'
      },
      subtotal: 900,
      totalPrice: 900,
      paymentMethod: 'cash',
      adminNote: 'Internal fulfillment note',
      status: 'confirmed'
    });

    const shippedOrderA = await Order.create({
      user: userA._id,
      items: [
        {
          product: product._id,
          title: 'Shipped Snapshot Title',
          image: 'https://example.com/snap1.jpg',
          price: 300,
          quantity: 1,
          lineTotal: 300
        }
      ],
      shippingAddress: {
        fullName: 'Customer A Snapshot',
        phone: '01099900012',
        city: 'Cairo',
        street: '10 Tahrir St'
      },
      subtotal: 300,
      totalPrice: 300,
      paymentMethod: 'cash',
      status: 'shipped'
    });

    await Product.findByIdAndUpdate(product._id, {
      name: 'Updated Product Name After Order',
      price: 999
    });

    const loginA = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: custAEmail, password: 'Password123!' })
    });
    const tokenA = (await loginA.json()).data.accessToken;

    const loginB = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: custBEmail, password: 'Password123!' })
    });
    const tokenB = (await loginB.json()).data.accessToken;

    // 1) سجل طلبات العميل A مع pagination وفلترة الحالة
    const listRes = await fetch(`${baseUrl}/orders?page=1&limit=5&status=confirmed`, {
      headers: { Authorization: `Bearer ${tokenA}` }
    });
    assert.equal(listRes.status, 200);
    const listBody = await listRes.json();
    assert.equal(listBody.data.orders.length, 1);
    assert.equal(listBody.data.orders[0].items[0].title, 'Original Snapshot Title');

    assert.equal(Object.hasOwn(listBody.data.orders[0], 'adminNote'), false);

    const detailRes = await fetch(`${baseUrl}/orders/${orderA._id}`, {
      headers: { Authorization: `Bearer ${tokenA}` }
    });
    assert.equal(detailRes.status, 200);
    const detailBody = await detailRes.json();
    assert.equal(Object.hasOwn(detailBody.data.order, 'adminNote'), false);

    // 2) منع العميل B من رؤية أو إلغاء طلب العميل A
    const forbiddenView = await fetch(`${baseUrl}/orders/${orderA._id}`, {
      headers: { Authorization: `Bearer ${tokenB}` }
    });
    assert.equal(forbiddenView.status, 403);

    const forbiddenCancel = await fetch(`${baseUrl}/orders/${orderA._id}/cancel`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokenB}` }
    });
    assert.equal(forbiddenCancel.status, 403);

    // 3) رفض إلغاء طلب في حالة shipped
    const invalidCancel = await fetch(`${baseUrl}/orders/${shippedOrderA._id}/cancel`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokenA}` }
    });
    assert.equal(invalidCancel.status, 409);

    // 4) إلغاء طلب مسموح بإلغائه (confirmed) وإرجاع المخزون مرة واحدة فقط
    const cancelRes = await fetch(`${baseUrl}/orders/${orderA._id}/cancel`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokenA}` }
    });
    assert.equal(cancelRes.status, 200);
    assert.equal(sentCount, 1);
    const cancelledBody = await cancelRes.json();
    assert.equal(cancelledBody.data.order.status, 'cancelled');
    assert.ok(cancelledBody.data.order.cancelledAt);
    assert.ok(cancelledBody.data.order.stockRestoredAt);
    assert.equal(Object.hasOwn(cancelledBody.data.order, 'adminNote'), false);
    assert.equal((await Order.findById(orderA._id)).adminNote, 'Internal fulfillment note');

    const productAfterFirstCancel = await Product.findById(product._id).lean();
    assert.equal(productAfterFirstCancel.stock, 10);

    // محاولة الإلغاء مرة ثانية يجب أن ترفض ولا تزيد المخزون مجدداً
    const secondCancelRes = await fetch(`${baseUrl}/orders/${orderA._id}/cancel`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokenA}` }
    });
    assert.equal(secondCancelRes.status, 409);

    const productAfterSecondCancel = await Product.findById(product._id).lean();
    assert.equal(productAfterSecondCancel.stock, 10);
  } finally {
    server.close();
  }
});
