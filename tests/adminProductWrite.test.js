import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import mongoose from 'mongoose';
import request from 'supertest';
import { v2 as cloudinary } from 'cloudinary';
import app from '../app.js';
import User from '../models/User.model.js';
import Category from '../models/Category.js';
import Product from '../models/Product.js';

const adminEmail = 'admin_prod_test@gmail.com';
const customerEmail = 'cust_prod_test@gmail.com';

test.before(async () => {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/kodaStore_test');
});

test.after(async () => {
  await Product.deleteMany({ name: /Test Admin Product/i });
  await Category.deleteMany({ slug: /test-admin-cat/i });
  await User.deleteMany({ email: { $in: [adminEmail, customerEmail] } });
  await mongoose.disconnect();
});

test('Admin can create, update, and delete products while non-admins are forbidden', async (t) => {
  process.env.CLOUDINARY_CLOUD_NAME = 'mock-cloud';
  process.env.CLOUDINARY_API_KEY = 'mock-key';
  process.env.CLOUDINARY_API_SECRET = 'mock-secret';
  const destroyed = [];
  let rejectOldImage = false;
  t.mock.method(cloudinary.uploader, 'destroy', (id, _options, cb) => {
    destroyed.push(id);
    if (rejectOldImage && id === 'test_prod_1') return cb(new Error('cloud delete failed'));
    return cb(null, { result: 'ok' });
  });
  let uploads = 0;
  t.mock.method(cloudinary.uploader, 'upload_stream', (_options, cb) => ({
    end() {
      const publicId = `mock-upload-${++uploads}`;
      cb(null, { public_id: publicId, secure_url: `https://example.com/${publicId}.jpg` });
    },
  }));
  const server = http.createServer(app).listen(0);
  const baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;

  try {
    await Product.deleteMany({ name: /Test Admin Product/i });
    await Category.deleteMany({ slug: /test-admin-cat/i });
    await User.deleteMany({ email: { $in: [adminEmail, customerEmail] } });

    await User.create({
      isVerified: true,
      username: 'Admin Test',
      email: adminEmail,
      password: 'Password123!',
      role: 'admin'
    });

    await User.create({
      isVerified: true,
      username: 'Customer Test',
      email: customerEmail,
      password: 'Password123!',
      role: 'customer'
    });

    const category = await Category.create({
      name: 'Test Admin Cat',
      slug: 'test-admin-cat'
    });

    const adminLogin = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: adminEmail, password: 'Password123!' })
    });
    const adminToken = (await adminLogin.json()).data.accessToken;

    const custLogin = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: customerEmail, password: 'Password123!' })
    });
    const custToken = (await custLogin.json()).data.accessToken;

    const createPayload = {
      name: 'Test Admin Product',
      shortDescription: 'Short test description',
      description: 'Full test product description',
      price: 500,
      discountPrice: 450,
      stock: 10,
      images: [{ public_id: 'test_prod_1', url: 'https://example.com/prod1.jpg' }],
      category: String(category._id)
    };

    // التحقق من رفض العميل العادي
    const forbiddenCreate = await fetch(`${baseUrl}/admin/products`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${custToken}`
      },
      body: JSON.stringify(createPayload)
    });
    assert.equal(forbiddenCreate.status, 403);

    // إنشاء منتج بواسطة الأدمن
    const createRes = await fetch(`${baseUrl}/admin/products`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify(createPayload)
    });
    assert.equal(createRes.status, 201);
    const createdProduct = (await createRes.json()).data.product;

    // تعديل المنتج بواسطة الأدمن
    const updateRes = await fetch(`${baseUrl}/admin/products/${createdProduct._id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({ price: 600, stock: 5 })
    });
    assert.equal(updateRes.status, 200);
    assert.equal((await updateRes.json()).data.product.price, 600);

    const path = `/api/v1/admin/products/${createdProduct._id}`;
    const auth = `Bearer ${adminToken}`;
    const renamed = await request(app).patch(path).set('Authorization', auth)
      .send({ name: 'Test Admin Product Renamed' }).expect(200);
    assert.equal(renamed.body.data.product.stock, 5);

    const discounted = await request(app).patch(path).set('Authorization', auth)
      .send({ discountPrice: 400 }).expect(200);
    assert.equal(discounted.body.data.product.price, 600);

    // Use a nonexistent category to force the database-backed validation to fail after upload.
    await request(app).patch(path).set('Authorization', auth)
      .field('category', new mongoose.Types.ObjectId().toString())
      .attach('images', Buffer.from('mock image'), { filename: 'mock.jpg', contentType: 'image/jpeg' })
      .expect(422);
    assert.deepEqual(destroyed, ['mock-upload-1']);
    assert.equal((await Product.findById(createdProduct._id)).images[0].public_id, 'test_prod_1');

    rejectOldImage = true;
    await request(app).delete(path).set('Authorization', auth).expect(502);
    assert.ok(await Product.exists({ _id: createdProduct._id }));

    const replaced = await request(app).patch(path).set('Authorization', auth)
      .field('removeImageIds', 'test_prod_1')
      .attach('images', Buffer.from('mock image'), { filename: 'mock.jpg', contentType: 'image/jpeg' })
      .expect(200);
    assert.equal(replaced.body.warnings[0].code, 'CLOUDINARY_DELETE_FAILED');
    assert.equal((await Product.findById(createdProduct._id)).images[0].public_id, 'mock-upload-2');
    assert.ok(!destroyed.includes('mock-upload-2'));

    // حذف المنتج بواسطة الأدمن
    const deleteRes = await fetch(`${baseUrl}/admin/products/${createdProduct._id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert.equal(deleteRes.status, 200);
  } finally {
    server.close();
  }
});