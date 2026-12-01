import { createProductSchema } from '../src/validators/product.validator.js';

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

  it('accepts a valid body without sku and applies defaults', () => {
    const { value, error } = createProductSchema.validate(valid);
    expect(error).toBeUndefined();
    expect(value.stock).toBe(0);   // القيمة الافتراضية للمخزون
  });

  it('normalizes sku when provided', () => {
    const { value } = createProductSchema.validate({ ...valid, sku: 'a1' });
    expect(value.sku).toBe('A1');   // اتحوّل لحروف كبيرة
  });

  it('reports every invalid field at once', () => {
    // abortEarly: false -> يرجّع كل الأخطاء مرة واحدة مش أول واحد بس
    const { error } = createProductSchema.validate({ name: 'A', price: -1 }, { abortEarly: false });
    const fields = error.details.map((d) => d.path[0]);
    expect(fields).toEqual(
      expect.arrayContaining(['name', 'shortDescription', 'description', 'price', 'images', 'category'])
    );
  });

  it('rejects discountPrice higher than price, empty images and a malformed category id', () => {
    // السعر بعد الخصم أعلى من الأصلي
    expect(createProductSchema.validate({ ...valid, discountPrice: 15 }).error).toBeDefined();
    // لازم صورة واحدة على الأقل
    expect(createProductSchema.validate({ ...valid, images: [] }).error).toBeDefined();
    // الـ category id لازم يكون بصيغة ObjectId صحيحة
    expect(createProductSchema.validate({ ...valid, category: 'xyz' }).error).toBeDefined();
  });
});