import { describe, test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../app.js';
import Product from '../models/Product.js';
import Category from '../models/Category.js';

const userId = '000000000000000000000001';
let mongo, cat, base;

// داتابيز MongoDB وهمية في الذاكرة: الـ tests متلمسش أي بيانات حقيقية
before(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  await Category.init();   // بيبني الـ unique indexes قبل الاختبارات
  await Product.init();    // (وإلا اختبار تكرار الـ sku مش هيفشل)
});

after(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

// قبل كل test: نمسح كل حاجة، فكل test مستقل عن اللي قبله
beforeEach(async () => {
  await Product.deleteMany({});
  await Category.deleteMany({});
  cat = await Category.create({ name: 'Fruits' });
  // بيانات أساسية صالحة (فيها كل الحقول الإجبارية)، كل test بيضيف عليها أو يعدّل فيها اللي يخصه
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

describe('Public API (#15)', () => {
  test('excludes inactive products', async () => {
    await Product.create({ ...base, name: 'Apple', sku: 'A1' });
    await Product.create({ ...base, name: 'Hidden', sku: 'H1', isActive: false });
    const res = await request(app).get('/api/products');
    assert.equal(res.status, 200);
    assert.equal(res.body.meta.total, 1);   // المخفي مش محسوب
  });

  test('combines filters', async () => {
    await Product.create({ ...base, name: 'Apple', sku: 'A1', featured: true });
    await Product.create({ ...base, name: 'Apricot', sku: 'A2', price: 50 });   // غالي: بره نطاق السعر
    await Product.create({ ...base, name: 'Banana', sku: 'B1' });                // مش مطابق للبحث
    const res = await request(app).get('/api/products?q=ap&maxPrice=20&featured=true');
    assert.equal(res.body.meta.total, 1);
    assert.equal(res.body.data[0].name, 'Apple');
  });

  test('paginates deterministically', async () => {
    for (let i = 1; i <= 5; i++) {
      await Product.create({ ...base, name: `P${i}`, sku: `P${i}` });
    }
    // 5 منتجات، صفحة من 2: الصفحة 3 فيها منتج واحد بس
    const res = await request(app).get('/api/products?limit=2&page=3&sort=name_asc');
    assert.equal(res.body.data.length, 1);
    assert.equal(res.body.meta.total, 5);
    assert.equal(res.body.meta.totalPages, 3);
    assert.equal(res.body.meta.hasNext, false);
  });

  test('rejects invalid query with 400', async () => {
    const res = await request(app).get('/api/products?minPrice=abc');
    assert.equal(res.status, 400);
    assert.equal(res.body.errors[0].field, 'minPrice');
  });

  test('returns 404 for unknown slug', async () => {
    const res = await request(app).get('/api/products/nope');
    assert.equal(res.status, 404);
  });

  test('returns product detail by slug with price, stock and rating', async () => {
    await Product.create({
      ...base, name: 'Apple', sku: 'A1', price: 25, discountPrice: 20, stock: 3,
      reviews: [
        { user: new mongoose.Types.ObjectId(), rating: 5 },
        { user: new mongoose.Types.ObjectId(), rating: 4 },
      ],
    });
    const res = await request(app).get('/api/products/apple');
    assert.equal(res.status, 200);
    assert.equal(res.body.data.name, 'Apple');
    assert.equal(res.body.data.slug, 'apple');
    assert.equal(res.body.data.price, 25);
    assert.equal(res.body.data.discountPrice, 20);
    assert.equal(res.body.data.finalPrice, 20);
    assert.equal(res.body.data.discountPercent, 20);   // (1 - 20/25) * 100
    assert.equal(res.body.data.stock, 3);
    assert.equal(res.body.data.inStock, true);
    assert.deepEqual(res.body.data.rating, { average: 4.5, count: 2 });
    assert.deepEqual(res.body.data.category, { name: 'Fruits', slug: 'fruits' });
  });

  test('returns the original price when discountPrice is 0', async () => {
    await Product.create({ ...base, name: 'Zero Off', sku: 'Z0', price: 50, discountPrice: 0 });
    const res = await request(app).get('/api/products/zero-off');
    assert.equal(res.body.data.price, 50);
    assert.equal(res.body.data.discountPrice, null);
    assert.equal(res.body.data.finalPrice, 50);
    assert.equal(res.body.data.discountPercent, 0);
  });

  test('returns related products from the same category only', async () => {
    const veg = await Category.create({ name: 'Vegetables' });
    await Product.create({ ...base, name: 'Apple', sku: 'A1' });
    await Product.create({ ...base, name: 'Banana', sku: 'B1' });
    await Product.create({ ...base, name: 'Hidden Fruit', sku: 'H1', isActive: false });
    await Product.create({ ...base, name: 'Tomato', sku: 'T1', category: veg._id });

    const res = await request(app).get('/api/products/apple/related');
    assert.equal(res.status, 200);
    // من غير Apple نفسه، ومن غير المخفي، ومن غير القسم التاني
    assert.deepEqual(res.body.data.map((p) => p.name), ['Banana']);
  });

  test('returns 404 for related of an unknown slug', async () => {
    const res = await request(app).get('/api/products/nope/related');
    assert.equal(res.status, 404);
  });

  test('lists active categories only, sorted by name', async () => {
    const veg = await Category.create({ name: 'Vegetables' });
    await Category.create({ name: 'Leafy', parent: veg._id });
    await Category.create({ name: 'Old', isActive: false });   // غير نشط: مش المفروض يظهر

    const res = await request(app).get('/api/products/categories');
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.data.map((c) => c.name), ['Fruits', 'Leafy', 'Vegetables']);
    assert.ok(res.body.data.find((c) => c.name === 'Leafy').parent);
  });

  test('filters by category slug and returns empty for an unknown one', async () => {
    const veg = await Category.create({ name: 'Vegetables' });
    await Product.create({ ...base, name: 'Apple', sku: 'A1' });
    await Product.create({ ...base, name: 'Tomato', sku: 'T1', category: veg._id });

    const ok = await request(app).get('/api/products?category=vegetables');
    assert.equal(ok.body.meta.total, 1);
    assert.equal(ok.body.data[0].name, 'Tomato');

    // قسم مش موجود = 200 بنتيجة فاضية (مش 404)
    const none = await request(app).get('/api/products?category=nope');
    assert.equal(none.status, 200);
    assert.deepEqual(none.body.data, []);
    assert.equal(none.body.meta.total, 0);
  });
});