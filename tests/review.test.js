import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../app.js';
import User from '../models/User.model.js';
import Product from '../models/Product.js';
import Category from '../models/Category.js';

process.env.JWT_SECRET ??= 'test-secret';

// داتابيز خاصة بالملف ده (node --test بيشغّل الملفات بالتوازي)
const uri = new URL(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017');
uri.pathname = `/koda_reviews_test_${process.pid}`;

let admin, aliceToken, bobToken, adminToken, base, p;
const R = (id) => `/api/v1/products/${id}/reviews`;
const withToken = (req, token) => (token ? req.set('Authorization', `Bearer ${token}`) : req);
const post = (path, token, body) => withToken(request(app).post(path), token).send(body);
const del = (path, token) => withToken(request(app).delete(path), token);

before(async () => {
  await mongoose.connect(uri.toString());
  await mongoose.connection.dropDatabase();
  await Category.init();
  await Product.init();
  const mk = (name, role) => User.create({
    username: `${name} Reviewer`, email: `reviews_${name.toLowerCase()}@gmail.com`,
    password: 'Password123!', role, isVerified: true,
  });
  admin = await mk('Admin', 'admin');
  const alice = await mk('Alice', 'customer');
  const bob = await mk('Bob', 'customer');
  [adminToken, aliceToken, bobToken] = await Promise.all([admin, alice, bob].map((u) => u.generateToken()));
});

after(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

beforeEach(async () => {
  await Product.deleteMany({});
  await Category.deleteMany({});
  const cat = await Category.create({ name: 'Fruits' });
  base = {
    price: 10, stock: 5, category: cat._id, createdBy: admin._id,
    shortDescription: 'Short', description: 'Long description',
    images: [{ url: 'https://example.com/a.jpg', public_id: 'koda/a' }],
  };
  p = await Product.create({ ...base, name: 'Apple', sku: 'A1' });
});

describe('product reviews', () => {
  it('lists reviews publicly, empty at first, and 404 for missing or inactive products', async () => {
    const empty = await request(app).get(R(p._id));
    assert.equal(empty.status, 200);
    assert.deepEqual(empty.body.data, []);
    assert.equal(empty.body.summary.count, 0);
    assert.equal(empty.body.summary.average, 0);

    const hidden = await Product.create({ ...base, name: 'Ghost', sku: 'G1', isActive: false });
    assert.equal((await request(app).get(R(hidden._id))).status, 404);
    assert.equal((await post(R(hidden._id), aliceToken, { rating: 5 })).status, 404);
    assert.equal((await request(app).get(R(new mongoose.Types.ObjectId()))).status, 404);
  });

  it('requires a signed-in user and validates the body (422)', async () => {
    assert.equal((await post(R(p._id), null, { rating: 5 })).status, 401);

    for (const body of [{}, { rating: 0 }, { rating: 6 }, { rating: 3.5 }, { rating: 5, comment: 'x'.repeat(1001) }]) {
      const bad = await post(R(p._id), aliceToken, body);
      assert.equal(bad.status, 422, JSON.stringify(body));
      assert.equal(bad.body.error.code, 'VALIDATION_ERROR');
    }
    assert.equal((await post(`${R('xyz')}`, aliceToken, { rating: 5 })).status, 422);
    assert.equal((await Product.findById(p._id)).numReviews, 0);   // مفيش حاجة اتحفظت
  });

  it('adds reviews and keeps averageRating and numReviews correct', async () => {
    const first = await post(R(p._id), aliceToken, { rating: 5, comment: 'Great' });
    assert.equal(first.status, 201);
    assert.equal(first.body.data.rating, 5);
    assert.equal(first.body.data.user.username, 'Alice Reviewer');
    assert.deepEqual([first.body.summary.average, first.body.summary.count], [5, 1]);

    const second = await post(R(p._id), bobToken, { rating: 4 });
    assert.deepEqual([second.body.summary.average, second.body.summary.count], [4.5, 2]);

    const fresh = await Product.findById(p._id);   // القيم اتخزنت في الداتابيز
    assert.deepEqual([fresh.averageRating, fresh.numReviews, fresh.reviews.length], [4.5, 2, 2]);

    const list = await request(app).get(R(p._id));
    assert.deepEqual(list.body.data.map((r) => r.user.username), ['Bob Reviewer', 'Alice Reviewer']);   // الأحدث الأول
    assert.ok(!('email' in list.body.data[0].user));                                                    // مفيش إيميل
    assert.deepEqual(list.body.summary.distribution, { 1: 0, 2: 0, 3: 0, 4: 1, 5: 1 });
    assert.equal(list.body.meta.total, 2);

    const page2 = await request(app).get(`${R(p._id)}?limit=1&page=2`);
    assert.deepEqual(page2.body.data.map((r) => r.user.username), ['Alice Reviewer']);
    assert.equal(page2.body.meta.hasNext, false);
  });

  it('allows only one review per user', async () => {
    await post(R(p._id), aliceToken, { rating: 5 });
    const dup = await post(R(p._id), aliceToken, { rating: 1 });
    assert.equal(dup.status, 409);
    assert.equal(dup.body.error.code, 'REVIEW_EXISTS');

    const fresh = await Product.findById(p._id);
    assert.deepEqual([fresh.averageRating, fresh.numReviews], [5, 1]);   // التكرار ما غيّرش حاجة
  });

  it('keeps one review per user and correct totals under concurrent writes', async () => {
    const results = await Promise.all([
      post(R(p._id), aliceToken, { rating: 5 }),
      post(R(p._id), aliceToken, { rating: 5 }),
      post(R(p._id), bobToken, { rating: 3 }),
    ]);
    assert.deepEqual(results.map(({ status }) => status).sort(), [201, 201, 409]);

    const fresh = await Product.findById(p._id);
    assert.deepEqual([fresh.reviews.length, fresh.numReviews, fresh.averageRating], [2, 2, 4]);
  });

  it('lets the owner or an admin delete, rejects others, and resets to 0 after the last review', async () => {
    const a = await post(R(p._id), aliceToken, { rating: 5 });
    const b = await post(R(p._id), bobToken, { rating: 3 });
    const aId = a.body.data.id;
    const bId = b.body.data.id;

    assert.equal((await del(`${R(p._id)}/${aId}`)).status, 401);
    assert.equal((await del(`${R(p._id)}/${aId}`, bobToken)).status, 403);   // مش صاحبه ومش admin

    const own = await del(`${R(p._id)}/${bId}`, bobToken);
    assert.equal(own.status, 200);
    assert.deepEqual([own.body.summary.average, own.body.summary.count], [5, 1]);

    const byAdmin = await del(`${R(p._id)}/${aId}`, adminToken);   // آخر تقييم
    assert.equal(byAdmin.status, 200);
    assert.deepEqual([byAdmin.body.summary.average, byAdmin.body.summary.count], [0, 0]);

    const fresh = await Product.findById(p._id);
    assert.deepEqual([fresh.averageRating, fresh.numReviews, fresh.reviews.length], [0, 0, 0]);

    assert.equal((await del(`${R(p._id)}/${aId}`, adminToken)).status, 404);   // اتمسح خلاص
    assert.equal((await del(`${R(p._id)}/xyz`, adminToken)).status, 422);
  });

  it('rejects two reviews from the same user at the model level', async () => {
    const u = new mongoose.Types.ObjectId();
    await assert.rejects(
      Product.create({ ...base, name: 'Dup', sku: 'D1', reviews: [{ user: u, rating: 5 }, { user: u, rating: 4 }] }),
      /only once/,
    );
  });
});