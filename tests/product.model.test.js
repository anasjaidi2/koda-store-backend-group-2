import { describe, test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import Product from '../models/Product.js';
import Category from '../models/Category.js';
import { createProductSchema } from '../validation/product.validator.js';

const userId = '000000000000000000000001';
const dbName = `koda_product_test_${randomUUID()}`;
let cat, base;

// Use a fresh database for this suite, separate from the other integration tests.
before(async () => {
  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017';
  await mongoose.connect(uri, { dbName, serverSelectionTimeoutMS: 5000 });
  await Category.init();
  await Product.init();   // بيبني الـ unique indexes والـ text index قبل الاختبارات
});

after(async () => {
  try {
    if (mongoose.connection.readyState === 1 && mongoose.connection.name === dbName) {
      await mongoose.connection.dropDatabase();
    }
  } finally {
    await mongoose.disconnect();
  }
});

// قبل كل test: نمسح كل حاجة، فكل test مستقل عن اللي قبله
beforeEach(async () => {
  await Product.deleteMany({});
  await Category.deleteMany({});
  cat = await Category.create({ name: 'Fruits' });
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

describe('Product model', () => {
  test('enforces product text limits in the model and request validator', () => {
    const { createdBy, ...request } = base;
    const valid = {
      ...request,
      category: cat.id,
      name: 'n'.repeat(200),
      shortDescription: 's'.repeat(500),
    };

    assert.equal(createProductSchema.validate(valid).error, undefined);
    assert.equal(new Product({ ...valid, createdBy }).validateSync(), undefined);

    for (const field of ['name', 'shortDescription']) {
      const invalid = { ...valid, [field]: valid[field] + 'x' };
      assert.deepEqual(createProductSchema.validate(invalid).error.details[0].path, [field]);
      assert.equal(new Product({ ...invalid, createdBy }).validateSync().errors[field].kind, 'maxlength');
    }
  });

  test('generates unique slugs', async () => {
    const a = await Product.create({ ...base, name: 'Apple', sku: 'A1' });
    const b = await Product.create({ ...base, name: 'Apple', sku: 'A2' });
    assert.deepEqual([a.slug, b.slug], ['apple', 'apple-1']);
  });

  test('rejects duplicate sku', async () => {
    await Product.create({ ...base, name: 'Alpha', sku: 'A1' });
    // 'a1' بحروف صغيرة: بتتحول لـ 'A1' تلقائي، فبتتعامل كتكرار
    await assert.rejects(
      () => Product.create({ ...base, name: 'Beta', sku: 'a1' }),
      /duplicate|E11000/i
    );
  });

  test('sanitizes html and normalizes tags', async () => {
    const p = await Product.create({
      ...base, name: '<b>Apple</b>', sku: 'S1', tags: ['Fresh', ' fresh ', ''],
    });
    assert.equal(p.name, 'Apple');          // الـ HTML اتشال
    assert.deepEqual(p.tags, ['fresh']);     // trim + حروف صغيرة + من غير تكرار + من غير فاضي
  });

  test('rejects negative price and discountPrice > price', async () => {
    await assert.rejects(
      () => Product.create({ ...base, name: 'Test One', sku: 'X1', price: -1 }),
      /price/
    );
    await assert.rejects(
      () => Product.create({ ...base, name: 'Test Two', sku: 'X2', price: 10, discountPrice: 15 }),
      /discountPrice/
    );
  });

  test('treats discountPrice 0 as no discount (the product is not free)', async () => {
    const p = await Product.create({ ...base, name: 'Zero Discount', sku: 'D0', price: 100, discountPrice: 0 });
    assert.equal(p.discountPrice, 0);   // القيمة بتتخزن زي ما هي
    assert.equal(p.finalPrice, 100);    // لكن السعر الفعلي هو الأصلي
  });

  test('uses discountPrice as the final price when it is valid', async () => {
    const p = await Product.create({ ...base, name: 'Real Discount', sku: 'D1', price: 100, discountPrice: 80 });
    assert.equal(p.finalPrice, 80);
  });

  test('rejects a category that does not exist', async () => {
    await assert.rejects(
      () => Product.create({ ...base, name: 'Test Three', sku: 'X3', category: new mongoose.Types.ObjectId() }),
      /category does not exist/
    );
  });

  test('rejects subcategory that is not under the category', async () => {
    const veg = await Category.create({ name: 'Vegetables' });
    const leafy = await Category.create({ name: 'Leafy', parent: veg._id });
    // base.category هو Fruits، لكن leafy تابع لـ Vegetables
    await assert.rejects(
      () => Product.create({ ...base, name: 'Test Four', sku: 'X4', subcategory: leafy._id }),
      /Subcategory must belong/
    );
  });

  test('accepts a valid subcategory', async () => {
    const citrus = await Category.create({ name: 'Citrus', parent: cat._id });
    const p = await Product.create({ ...base, name: 'Orange', sku: 'O1', subcategory: citrus._id });
    assert.deepEqual(p.subcategory, citrus._id);
  });

  test('requires at least one image and both descriptions', async () => {
    await assert.rejects(
      () => Product.create({ ...base, name: 'No Image', sku: 'N1', images: [] }),
      /at least one image/
    );

    const { shortDescription, description, ...noDesc } = base;
    await assert.rejects(
      () => Product.create({ ...noDesc, name: 'No Desc', sku: 'N2' }),
      /shortDescription|description/
    );
  });

  test('allows several products without sku', async () => {
    await Product.create({ ...base, name: 'No Sku One' });
    const b = await Product.create({ ...base, name: 'No Sku Two' });
    assert.equal(b.sku, undefined);
  });
});

describe('Reviews and calcAverageRating', () => {
  // تقييم من مستخدم جديد كل مرة
  const review = (rating) => ({ user: new mongoose.Types.ObjectId(), rating });

  test('is 0 / 0 when there are no reviews', async () => {
    const p = await Product.create({ ...base, name: 'No Reviews', sku: 'NR1' });
    assert.deepEqual([p.numReviews, p.averageRating], [0, 0]);
    assert.equal(p.calcAverageRating(), 0);
  });

  test('calculates averageRating and numReviews on create', async () => {
    const p = await Product.create({
      ...base, name: 'Rated', sku: 'R1', reviews: [review(5), review(3)],
    });
    assert.equal(p.numReviews, 2);
    assert.equal(p.averageRating, 4);
  });

  test('rounds the average to one decimal', async () => {
    const p = await Product.create({
      ...base, name: 'Rounded', sku: 'R2', reviews: [review(5), review(4), review(4)],
    });
    assert.equal(p.averageRating, 4.3);   // 13 / 3 = 4.333...
  });

  test('updates when a review is added or removed, and resets to 0 after the last one', async () => {
    const p = await Product.create({ ...base, name: 'Rated Two', sku: 'R3' });

    p.reviews.push(review(5));
    p.reviews.push(review(2));
    await p.save();
    assert.deepEqual([p.numReviews, p.averageRating], [2, 3.5]);

    p.reviews.pull(p.reviews[0]._id);
    await p.save();
    assert.deepEqual([p.numReviews, p.averageRating], [1, 2]);

    p.reviews.pull(p.reviews[0]._id);   // آخر تقييم
    await p.save();
    const fresh = await Product.findById(p._id);   // نقرا من الداتابيز عشان نتأكد إنها اتخزنت
    assert.deepEqual([fresh.numReviews, fresh.averageRating], [0, 0]);
  });

  test('rejects a rating outside 1..5', async () => {
    await assert.rejects(
      () => Product.create({ ...base, name: 'Bad Rating', sku: 'R4', reviews: [review(6)] }),
      /rating/
    );
  });
});

describe('Search index', () => {
  test('has a text index that finds products by name, brand and tags', async () => {
    await Product.create({ ...base, name: 'Red Apple', sku: 'T1', brand: 'FarmCo', tags: ['organic'] });
    await Product.create({ ...base, name: 'Banana', sku: 'T2', tags: ['tropical'] });

    const indexes = await Product.collection.indexes();
    assert.equal(indexes.some((i) => i.name === 'product_text_search'), true);

    const byTag = await Product.find({ $text: { $search: 'organic' } });
    assert.deepEqual(byTag.map((p) => p.name), ['Red Apple']);

    const byBrand = await Product.find({ $text: { $search: 'farmco' } });   // من غير حساسية لحالة الحروف
    assert.deepEqual(byBrand.map((p) => p.name), ['Red Apple']);
  });
});
