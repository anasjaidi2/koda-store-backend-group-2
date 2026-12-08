import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import mongoose from 'mongoose';
import app from '../app.js';
import User from '../models/User.model.js';
import Product from '../models/Product.js';
import Category from '../models/Category.js';

process.env.JWT_SECRET ??= 'test-secret';   // التوكن بيتوقّع وقت التشغيل، فده بيكفي لو المتغير مش متظبّط محلياً

// داتابيز خاصة بالملف ده (نفس السيرفر بس اسم تاني)
const uri = new URL(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017');
uri.pathname = '/koda_admin_products_test';

const A = '/api/v1/admin/products';
let server, baseUrl, admin, adminToken, customerToken, cat, base;

const get = async (path, token = adminToken) => {
  const res = await fetch(baseUrl + path, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  return { status: res.status, body: await res.json() };
};
const names = (r) => r.body.data.map((p) => p.name);

before(async () => {
  await mongoose.connect(uri.toString());
  await mongoose.connection.dropDatabase();
  await Category.init();
  await Product.init();
  admin = await User.create({ username: 'Admin Products Test', email: 'admin_products_test@gmail.com', password: 'Password123!', role: 'admin', isVerified: true });
  const customer = await User.create({ username: 'Customer Products Test', email: 'customer_products_test@gmail.com', password: 'Password123!', role: 'customer', isVerified: true });
  adminToken = await admin.generateToken();
  customerToken = await customer.generateToken();
  server = http.createServer(app).listen(0);
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) server.close();
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

beforeEach(async () => {
  await Product.deleteMany({});
  await Category.deleteMany({});
  cat = await Category.create({ name: 'Fruits' });
  base = {
    price: 10, stock: 5, category: cat._id, createdBy: admin._id,
    shortDescription: 'Short', description: 'Long description',
    images: [{ url: 'https://example.com/a.jpg', public_id: 'koda/a' }],
  };
});

describe('admin products', () => {
  it('rejects guests (401) and customers (403)', async () => {
    const guest = await get(A, null);
    assert.equal(guest.status, 401);
    const customer = await get(A, customerToken);
    assert.equal(customer.status, 403);
    assert.equal(customer.body.error.code, 'FORBIDDEN');
  });

  it('shows inactive products to the admin but never to the public', async () => {
    const ghost = await Product.create({ ...base, name: 'Ghost', sku: 'G1', isActive: false });
    assert.ok(names(await get(A)).includes('Ghost'));
    assert.equal((await get(`${A}/${ghost._id}`)).status, 200);

    assert.ok(!names(await get('/api/v1/products', null)).includes('Ghost'));
    assert.equal((await get(`/api/v1/products/${ghost._id}`, null)).status, 404);
  });

  it('filters by search (name, sku), active, featured, stock, category and subcategory', async () => {
    const veg = await Category.create({ name: 'Vegetables' });
    const leafy = await Category.create({ name: 'Leafy', parent: veg._id });
    await Product.create({ ...base, name: 'Apple', sku: 'A1', featured: true });
    await Product.create({ ...base, name: 'Apricot', sku: 'A2', stock: 0 });
    await Product.create({ ...base, name: 'Banana', sku: 'B1', isActive: false });
    const spinach = await Product.create({ ...base, name: 'Spinach', sku: 'S1', category: veg._id, subcategory: leafy._id });

    assert.deepEqual(names(await get(`${A}?search=apple`)), ['Apple']);
    assert.deepEqual(names(await get(`${A}?search=a2`)), ['Apricot']);        // بالـ SKU
    assert.deepEqual(names(await get(`${A}?active=false`)), ['Banana']);
    assert.deepEqual(names(await get(`${A}?featured=true`)), ['Apple']);
    assert.deepEqual(names(await get(`${A}?stock=out`)), ['Apricot']);
    assert.deepEqual(names(await get(`${A}?category=vegetables`)), ['Spinach']);        // slug
    assert.deepEqual(names(await get(`${A}?category=${veg._id}`)), ['Spinach']);        // id
    assert.deepEqual(names(await get(`${A}?category=vegetables&subcategory=leafy`)), ['Spinach']);
    assert.deepEqual(names(await get(`${A}?category=nope`)), []);
    assert.equal(String(spinach.subcategory), String(leafy._id));
  });

  it('keeps counts on the search/category base and totals on the filtered list', async () => {
    await Product.create({ ...base, name: 'Apple Red', sku: 'AP1', featured: true });
    await Product.create({ ...base, name: 'Apple Green', sku: 'AP2' });
    await Product.create({ ...base, name: 'Apple Old', sku: 'AP3', stock: 0 });
    await Product.create({ ...base, name: 'Banana', sku: 'BN1' });

    const out = await get(`${A}?search=apple&stock=out`);
    assert.equal(out.body.meta.total, 1);                                              // المفلتر
    assert.deepEqual(out.body.counts, { featured: 1, inStock: 2, outOfStock: 1 });     // مش متأثر بـ stock

    const paged = await get(`${A}?search=apple&limit=2&page=2`);
    assert.equal(paged.body.data.length, 1);
    assert.deepEqual(
      [paged.body.meta.total, paged.body.meta.totalPages, paged.body.meta.hasNext],
      [3, 2, false],
    );
  });

  it('returns the detail with the creator and effective price, 404 when missing, 422 when malformed', async () => {
    const p = await Product.create({ ...base, name: 'Apple', sku: 'A1', price: 100, discountPrice: 0 });
    const ok = await get(`${A}/${p._id}`);
    assert.equal(ok.status, 200);
    assert.equal(ok.body.data.finalPrice, 100);               // خصم صفر = السعر الأصلي
    assert.equal(ok.body.data.createdBy.username, 'Admin Products Test');
    assert.equal(ok.body.data.description, 'Long description');

    const missing = await get(`${A}/${new mongoose.Types.ObjectId()}`);
    assert.equal(missing.status, 404);
    assert.equal(missing.body.error.code, 'NOT_FOUND');
    assert.equal((await get(`${A}/xyz`)).status, 422);
  });

  it('rejects bad queries with VALIDATION_ERROR (422) and includes field errors', async () => {
    const bad = await get(`${A}?stock=maybe&limit=500`);
    assert.equal(bad.status, 422);
    assert.equal(bad.body.error.code, 'VALIDATION_ERROR');
    assert.ok('stock' in bad.body.error.fields && 'limit' in bad.body.error.fields);
  });
});