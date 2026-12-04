import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import Product from '../models/Product.js';
import Category from '../models/Category.js';
import app from '../app.js';

const P = '/api/v1/products';
let mongo, cat, base;

function assertObjectSubset(actual, expected) {
  assert.ok(actual && typeof actual === 'object', 'Expected an object');
  for (const [key, value] of Object.entries(expected)) {
    if (value && typeof value === 'object' && !Array.isArray(value) && !(value instanceof RegExp)) {
      assertObjectSubset(actual[key], value);
    } else if (Array.isArray(value)) {
      assert.deepEqual(actual[key], value);
    } else {
      assert.strictEqual(actual[key], value);
    }
  }
}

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
  cat = await Category.create({ name: 'Fruits' });
  base = {
    price: 10,
    stock: 5,
    category: cat._id,
    createdBy: '000000000000000000000001',
    shortDescription: 'Short',
    description: 'Long description',
    images: [{ url: 'https://example.com/a.jpg', public_id: 'koda/a' }],
  };
});

const names = (res) => res.body.data.map((p) => p.name);

describe('GET /products', () => {
  it('returns only active products in the shared envelope', async () => {
    await Product.create({ ...base, name: 'Apple', sku: 'A1' });
    await Product.create({ ...base, name: 'Hidden', sku: 'H1', isActive: false });
    const res = await request(app).get(P);
    assert.strictEqual(res.status, 200);
    assert.deepEqual(names(res), ['Apple']);
    assertObjectSubset(res.body.meta, {
      total: 1,
      page: 1,
      limit: 12,
      totalPages: 1,
      hasNext: false,
    });
  });

  it('returns 200 with data [] and meta when nothing matches', async () => {
    const res = await request(app).get(`${P}?search=zzz`);
    assert.strictEqual(res.status, 200);
    assert.deepEqual(res.body.data, []);
    assert.strictEqual(res.body.meta.total, 0);
  });

  it('paginates with a stable order', async () => {
    for (let i = 1; i <= 5; i++) {
      await Product.create({ ...base, name: `P${i}`, sku: `P${i}` });
    }
    const seen = [];
    for (const page of [1, 2, 3]) {
      seen.push(...names(await request(app).get(`${P}?limit=2&page=${page}&sort=newest`)));
    }
    assert.strictEqual(new Set(seen).size, 5); // مفيش تكرار ولا نقص بين الصفحات
    const last = await request(app).get(`${P}?limit=2&page=3`);
    assert.strictEqual(last.body.data.length, 1);
    assertObjectSubset(last.body.meta, { total: 5, totalPages: 3, hasNext: false });
  });

  it('combines search, price and featured filters', async () => {
    await Product.create({ ...base, name: 'Apple', sku: 'A1', featured: true });
    await Product.create({ ...base, name: 'Apricot', sku: 'A2', price: 50 });
    await Product.create({ ...base, name: 'Banana', sku: 'B1' });
    const res = await request(app).get(`${P}?search=ap&maxPrice=20&featured=true`);
    assert.deepEqual(names(res), ['Apple']);
  });

  it('filters and sorts by the effective price, and zero discount means the original price', async () => {
    await Product.create({ ...base, name: 'Alpha', sku: 'P1', price: 100, discountPrice: 50 }); // الفعلي 50
    await Product.create({ ...base, name: 'Bravo', sku: 'P2', price: 80 }); // 80
    await Product.create({ ...base, name: 'Charlie', sku: 'P3', price: 100, discountPrice: 0 }); // 100 (مش مجاني)

    assert.deepEqual(names(await request(app).get(`${P}?maxPrice=60`)), ['Alpha']);
    assert.deepEqual(names(await request(app).get(`${P}?sort=price`)), ['Alpha', 'Bravo', 'Charlie']);
    assert.deepEqual(names(await request(app).get(`${P}?sort=-price`)), ['Charlie', 'Bravo', 'Alpha']);

    const charlie = (await request(app).get(`${P}?search=charlie`)).body.data[0];
    assertObjectSubset(charlie, {
      price: 100,
      discountPrice: null,
      finalPrice: 100,
      discountPercent: 0,
    });
  });

  it('filters by category, subcategory and tags, and searches in tags', async () => {
    const veg = await Category.create({ name: 'Vegetables' });
    const leafy = await Category.create({ name: 'Leafy', parent: veg._id });
    await Product.create({
      ...base,
      name: 'Spinach',
      sku: 'S1',
      category: veg._id,
      subcategory: leafy._id,
      tags: ['green', 'fresh'],
    });
    await Product.create({ ...base, name: 'Tomato', sku: 'T1', category: veg._id, tags: ['fresh'] });
    await Product.create({ ...base, name: 'Apple', sku: 'A1' });

    assert.deepEqual(names(await request(app).get(`${P}?category=vegetables&subcategory=leafy`)), ['Spinach']);
    assert.deepEqual(names(await request(app).get(`${P}?tags=green`)), ['Spinach']);
    assert.deepEqual(names(await request(app).get(`${P}?tags=fresh`)).sort(), ['Spinach', 'Tomato']);
    assert.deepEqual(names(await request(app).get(`${P}?search=gree`)), ['Spinach']); // بحث جزئي في الـ tags
    assert.deepEqual(names(await request(app).get(`${P}?category=nope`)), []);
  });

  it('rejects bad queries with VALIDATION_ERROR (400)', async () => {
    const bad = await request(app).get(`${P}?minPrice=abc&sort=cheapest`);
    assert.strictEqual(bad.status, 400);
    assert.strictEqual(bad.body.error.code, 'VALIDATION_ERROR');
    const fields = Object.keys(bad.body.error.fields || {});
    assert.ok(fields.includes('minPrice') && fields.includes('sort'));

    assert.strictEqual((await request(app).get(`${P}?minPrice=50&maxPrice=10`)).status, 400);
    assert.strictEqual((await request(app).get(`${P}?limit=101`)).status, 400);
  });
});

describe('GET /products/:productId', () => {
  it('returns the detail with effective price, stock and rating', async () => {
    const p = await Product.create({
      ...base,
      name: 'Apple',
      sku: 'A1',
      price: 25,
      discountPrice: 20,
      stock: 3,
      tags: ['fresh'],
      reviews: [
        { user: new mongoose.Types.ObjectId(), rating: 5 },
        { user: new mongoose.Types.ObjectId(), rating: 4 },
      ],
    });
    const res = await request(app).get(`${P}/${p._id}`);
    assert.strictEqual(res.status, 200);
    assertObjectSubset(res.body.data, {
      id: String(p._id),
      name: 'Apple',
      price: 25,
      discountPrice: 20,
      finalPrice: 20,
      discountPercent: 20,
      stock: 3,
      inStock: true,
      rating: { average: 4.5, count: 2 },
      description: 'Long description',
      tags: ['fresh'],
    });
    assertObjectSubset(res.body.data.category, { name: 'Fruits', slug: 'fruits' });
  });

  it('returns NOT_FOUND (404) for a missing or inactive product, and 400 for a malformed id', async () => {
    const hidden = await Product.create({ ...base, name: 'Ghost', sku: 'G1', isActive: false });
    const inactive = await request(app).get(`${P}/${hidden._id}`);
    assert.strictEqual(inactive.status, 404);
    assert.strictEqual(inactive.body.error.code, 'NOT_FOUND');

    assert.strictEqual((await request(app).get(`${P}/${new mongoose.Types.ObjectId()}`)).status, 404);
    assert.strictEqual((await request(app).get(`${P}/xyz`)).status, 400);
  });
});

describe('GET /products/:productId/related', () => {
  it('returns active products of the same category without the source, capped by limit', async () => {
    const veg = await Category.create({ name: 'Vegetables' });
    const a = await Product.create({ ...base, name: 'Apple', sku: 'A1' });
    await Product.create({ ...base, name: 'Banana', sku: 'B1' });
    await Product.create({ ...base, name: 'Cherry', sku: 'C1' });
    await Product.create({ ...base, name: 'Hidden', sku: 'H1', isActive: false });
    await Product.create({ ...base, name: 'Tomato', sku: 'T1', category: veg._id });

    assert.deepEqual(names(await request(app).get(`${P}/${a._id}/related`)).sort(), ['Banana', 'Cherry']);
    assert.strictEqual((await request(app).get(`${P}/${a._id}/related?limit=1`)).body.data.length, 1);
    assert.strictEqual((await request(app).get(`${P}/${new mongoose.Types.ObjectId()}/related`)).status, 404);
  });
});

describe('GET /categories', () => {
  it('lists active categories with active product counts (zero allowed)', async () => {
    await Product.create({ ...base, name: 'Apple', sku: 'A1' });
    await Product.create({ ...base, name: 'Banana', sku: 'B1' });
    await Product.create({ ...base, name: 'Hidden', sku: 'H1', isActive: false });
    await Category.create({ name: 'Vegetables' });
    await Category.create({ name: 'Old', isActive: false });

    const res = await request(app).get('/api/v1/categories');
    assert.strictEqual(res.status, 200);
    assert.deepEqual(
      res.body.data.map((c) => [c.name, c.count]),
      [
        ['Fruits', 2],
        ['Vegetables', 0],
      ]
    );
  });
});