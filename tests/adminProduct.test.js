import { describe, test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../app.js';
import Product from '../models/Product.js';
import Category from '../models/Category.js';

// User model مش موجود هنا، فبنسجّل واحد بسيط عشان populate('createdBy') يشتغل.
if (!mongoose.models.User) {
  mongoose.model('User', new mongoose.Schema({ name: String, email: String }));
}

const userId = '000000000000000000000001';
let mongo, base;

before(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  await Category.init();
  await Product.init();
});

after(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

beforeEach(async () => {
  await Product.deleteMany({});
  await Category.deleteMany({});
  const cat = await Category.create({ name: 'Fruits' });
  // بيانات أساسية صالحة (فيها كل الحقول الإجبارية)
  base = {
    price: 10,
    stock: 5,
    category: cat._id,
    createdBy: userId,
    shortDescription: 'Short description',
    description: 'Full product description',
    images: [{ url: 'https://example.com/a.jpg', public_id: 'koda/a' }],
  };
});

// بيبعت طلب كأنه admin (الـ header ده بيقراه الـ auth المؤقت)
const asAdmin = (url) => request(app).get(url).set('x-test-role', 'admin');

describe('Admin Product API', () => {
  test('admin sees inactive products, public does not', async () => {
    await Product.create({ ...base, name: 'Ghost', sku: 'G1', isActive: false });

    const admin = await asAdmin('/api/admin/products');
    assert.ok(admin.body.data.map((p) => p.name).includes('Ghost'));

    // الـ public ممنوع يشوفه، لا في القائمة ولا في التفاصيل (مفيش تسريب)
    const pub = await request(app).get('/api/products');
    assert.ok(!pub.body.data.map((p) => p.name).includes('Ghost'));

    const detail = await request(app).get('/api/products/ghost');
    assert.equal(detail.status, 404);
  });

  test('blocks non-admin', async () => {
    // من غير header: 401 (مش مسجّل دخول)
    assert.equal((await request(app).get('/api/admin/products')).status, 401);
    // مسجّل لكن user عادي: 403 (ممنوع)
    const r = await request(app).get('/api/admin/products').set('x-test-role', 'user');
    assert.equal(r.status, 403);
  });

  test('counts follow the search but not the tab filter', async () => {
    await Product.create({ ...base, name: 'Apple Red', sku: 'AP1', featured: true });
    await Product.create({ ...base, name: 'Apple Green', sku: 'AP2' });
    await Product.create({ ...base, name: 'Apple Old', sku: 'AP3', stock: 0 });
    await Product.create({ ...base, name: 'Banana', sku: 'BN1' });

    const r = await asAdmin('/api/admin/products?q=apple&stockStatus=out_of_stock');
    assert.equal(r.body.meta.total, 1);   // total بيتبع كل الفلاتر (تفاح + خلصان = 1)
    // العدّادات بتتبع البحث (تفاح) بس، مش تاب stockStatus
    assert.deepEqual(r.body.counts, { featured: 1, inStock: 2, outOfStock: 1 });
  });

  test('returns product detail and 404 for a missing id', async () => {
    const p = await Product.create({ ...base, name: 'Apple', sku: 'A1' });
    const ok = await asAdmin(`/api/admin/products/${p._id}`);
    assert.equal(ok.status, 200);
    assert.equal(ok.body.data.sku, 'A1');

    const missing = await asAdmin(`/api/admin/products/${new mongoose.Types.ObjectId()}`);
    assert.equal(missing.status, 404);
  });

  test('rejects a bad id with 400', async () => {
    const r = await asAdmin('/api/admin/products/xyz');
    assert.equal(r.status, 400);
  });
});