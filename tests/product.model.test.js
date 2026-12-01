import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import Product from '../src/models/Product.js';
import Category from '../src/models/Category.js';

const userId = '000000000000000000000001';
let mongo, cat, base;

// داتابيز MongoDB وهمية في الذاكرة: الـ tests متلمسش أي بيانات حقيقية
beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  await Category.init();
  await Product.init();   // بيبني الـ unique indexes والـ text index قبل الاختبارات
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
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
  it('generates unique slugs', async () => {
    const a = await Product.create({ ...base, name: 'Apple', sku: 'A1' });
    const b = await Product.create({ ...base, name: 'Apple', sku: 'A2' });
    expect([a.slug, b.slug]).toEqual(['apple', 'apple-1']);
  });

  it('rejects duplicate sku', async () => {
    await Product.create({ ...base, name: 'Alpha', sku: 'A1' });
    // 'a1' بحروف صغيرة: بتتحول لـ 'A1' تلقائي، فبتتعامل كتكرار
    await expect(Product.create({ ...base, name: 'Beta', sku: 'a1' })).rejects.toThrow(/duplicate|E11000/i);
  });

  it('sanitizes html and normalizes tags', async () => {
    const p = await Product.create({
      ...base, name: '<b>Apple</b>', sku: 'S1', tags: ['Fresh', ' fresh ', ''],
    });
    expect(p.name).toBe('Apple');          // الـ HTML اتشال
    expect(p.tags).toEqual(['fresh']);     // trim + حروف صغيرة + من غير تكرار + من غير فاضي
  });

  it('rejects negative price and discountPrice > price', async () => {
    await expect(
      Product.create({ ...base, name: 'Test One', sku: 'X1', price: -1 })
    ).rejects.toThrow(/price/);
    await expect(
      Product.create({ ...base, name: 'Test Two', sku: 'X2', price: 10, discountPrice: 15 })
    ).rejects.toThrow(/discountPrice/);
  });

  it('treats discountPrice 0 as no discount (the product is not free)', async () => {
    const p = await Product.create({ ...base, name: 'Zero Discount', sku: 'D0', price: 100, discountPrice: 0 });
    expect(p.discountPrice).toBe(0);   // القيمة بتتخزن زي ما هي
    expect(p.finalPrice).toBe(100);    // لكن السعر الفعلي هو الأصلي
  });

  it('uses discountPrice as the final price when it is valid', async () => {
    const p = await Product.create({ ...base, name: 'Real Discount', sku: 'D1', price: 100, discountPrice: 80 });
    expect(p.finalPrice).toBe(80);
  });

  it('rejects a category that does not exist', async () => {
    await expect(
      Product.create({ ...base, name: 'Test Three', sku: 'X3', category: new mongoose.Types.ObjectId() })
    ).rejects.toThrow(/category does not exist/);
  });

  it('rejects subcategory that is not under the category', async () => {
    const veg = await Category.create({ name: 'Vegetables' });
    const leafy = await Category.create({ name: 'Leafy', parent: veg._id });
    // base.category هو Fruits، لكن leafy تابع لـ Vegetables
    await expect(
      Product.create({ ...base, name: 'Test Four', sku: 'X4', subcategory: leafy._id })
    ).rejects.toThrow(/Subcategory must belong/);
  });

  it('accepts a valid subcategory', async () => {
    const citrus = await Category.create({ name: 'Citrus', parent: cat._id });
    const p = await Product.create({ ...base, name: 'Orange', sku: 'O1', subcategory: citrus._id });
    expect(p.subcategory).toEqual(citrus._id);
  });

  it('requires at least one image and both descriptions', async () => {
    await expect(
      Product.create({ ...base, name: 'No Image', sku: 'N1', images: [] })
    ).rejects.toThrow(/at least one image/);

    const { shortDescription, description, ...noDesc } = base;
    await expect(
      Product.create({ ...noDesc, name: 'No Desc', sku: 'N2' })
    ).rejects.toThrow(/shortDescription|description/);
  });

  it('allows several products without sku', async () => {
    await Product.create({ ...base, name: 'No Sku One' });
    const b = await Product.create({ ...base, name: 'No Sku Two' });
    expect(b.sku).toBeUndefined();
  });
});

describe('Reviews and calcAverageRating', () => {
  // تقييم من مستخدم جديد كل مرة
  const review = (rating) => ({ user: new mongoose.Types.ObjectId(), rating });

  it('is 0 / 0 when there are no reviews', async () => {
    const p = await Product.create({ ...base, name: 'No Reviews', sku: 'NR1' });
    expect([p.numReviews, p.averageRating]).toEqual([0, 0]);
    expect(p.calcAverageRating()).toBe(0);
  });

  it('calculates averageRating and numReviews on create', async () => {
    const p = await Product.create({
      ...base, name: 'Rated', sku: 'R1', reviews: [review(5), review(3)],
    });
    expect(p.numReviews).toBe(2);
    expect(p.averageRating).toBe(4);
  });

  it('rounds the average to one decimal', async () => {
    const p = await Product.create({
      ...base, name: 'Rounded', sku: 'R2', reviews: [review(5), review(4), review(4)],
    });
    expect(p.averageRating).toBe(4.3);   // 13 / 3 = 4.333...
  });

  it('updates when a review is added or removed, and resets to 0 after the last one', async () => {
    const p = await Product.create({ ...base, name: 'Rated Two', sku: 'R3' });

    p.reviews.push(review(5));
    p.reviews.push(review(2));
    await p.save();
    expect([p.numReviews, p.averageRating]).toEqual([2, 3.5]);

    p.reviews.pull(p.reviews[0]._id);
    await p.save();
    expect([p.numReviews, p.averageRating]).toEqual([1, 2]);

    p.reviews.pull(p.reviews[0]._id);   // آخر تقييم
    await p.save();
    const fresh = await Product.findById(p._id);   // نقرا من الداتابيز عشان نتأكد إنها اتخزنت
    expect([fresh.numReviews, fresh.averageRating]).toEqual([0, 0]);
  });

  it('rejects a rating outside 1..5', async () => {
    await expect(
      Product.create({ ...base, name: 'Bad Rating', sku: 'R4', reviews: [review(6)] })
    ).rejects.toThrow(/rating/);
  });
});

describe('Search index', () => {
  it('has a text index that finds products by name, brand and tags', async () => {
    await Product.create({ ...base, name: 'Red Apple', sku: 'T1', brand: 'FarmCo', tags: ['organic'] });
    await Product.create({ ...base, name: 'Banana', sku: 'T2', tags: ['tropical'] });

    const indexes = await Product.collection.indexes();
    expect(indexes.some((i) => i.name === 'product_text_search')).toBe(true);

    const byTag = await Product.find({ $text: { $search: 'organic' } });
    expect(byTag.map((p) => p.name)).toEqual(['Red Apple']);

    const byBrand = await Product.find({ $text: { $search: 'farmco' } });   // من غير حساسية لحالة الحروف
    expect(byBrand.map((p) => p.name)).toEqual(['Red Apple']);
  });
});