import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createProductSchema } from '../validation/product.validator.js';

// بيختبر الـ Joi schema بتاع إنشاء المنتج بس (من غير داتابيز)
describe('createProductSchema (Joi)', () => {
  // body صالح: كل الحقول الإجبارية موجودة (SKU اختياري فمش موجود هنا)
  const valid = {
    name: 'Apple',
    shortDescription: 'Short',
    description: 'Long description',
    price: 10,
    images: [{ url: 'https://example.com/a.jpg', public_id: 'koda/a' }],
    category: '507f1f77bcf86cd799439011',
  };

  test('accepts a valid body without sku and applies defaults', () => {
    const { value, error } = createProductSchema.validate(valid);
    assert.equal(error, undefined);
    assert.equal(value.stock, 0);   // القيمة الافتراضية للمخزون
  });

  test('normalizes sku when provided', () => {
    const { value } = createProductSchema.validate({ ...valid, sku: 'a1' });
    assert.equal(value.sku, 'A1');   // اتحوّل لحروف كبيرة
  });

  test('reports every invalid field at once', () => {
    // abortEarly: false -> يرجّع كل الأخطاء مرة واحدة مش أول واحد بس
    const { error } = createProductSchema.validate({ name: 'A', price: -1 }, { abortEarly: false });
    const fields = error.details.map((d) => d.path[0]);
    for (const expectedField of ['name', 'shortDescription', 'description', 'price', 'images', 'category']) {
      assert.ok(fields.includes(expectedField), `Expected field "${expectedField}" to be reported`);
    }
  });

  test('rejects discountPrice higher than price, empty images and a malformed category id', () => {
    // السعر بعد الخصم أعلى من الأصلي
    assert.notEqual(createProductSchema.validate({ ...valid, discountPrice: 15 }).error, undefined);
    // لازم صورة واحدة على الأقل
    assert.notEqual(createProductSchema.validate({ ...valid, images: [] }).error, undefined);
    // الـ category id لازم يكون بصيغة ObjectId صحيحة
    assert.notEqual(createProductSchema.validate({ ...valid, category: 'xyz' }).error, undefined);
  });
});