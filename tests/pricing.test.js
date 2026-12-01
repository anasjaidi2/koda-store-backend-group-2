import { hasDiscount, getFinalPrice, getDiscountPercent } from '../src/utils/pricing.js';

// قاعدة السعر الفعلي: الخصم صفر أو مش موجود = السعر الأصلي ونسبة الخصم صفر
describe('pricing rule (finalPrice / discountPercent)', () => {
  it('returns the original price when discountPrice is 0 (the product is not free)', () => {
    const p = { price: 100, discountPrice: 0 };
    expect(hasDiscount(p)).toBe(false);
    expect(getFinalPrice(p)).toBe(100);
    expect(getDiscountPercent(p)).toBe(0);
  });

  it('returns the original price when discountPrice is missing or null', () => {
    expect(getFinalPrice({ price: 100 })).toBe(100);
    expect(getFinalPrice({ price: 100, discountPrice: null })).toBe(100);
    expect(getDiscountPercent({ price: 100 })).toBe(0);
  });

  it('uses discountPrice when it is greater than 0 and lower than price', () => {
    const p = { price: 100, discountPrice: 80 };
    expect(hasDiscount(p)).toBe(true);
    expect(getFinalPrice(p)).toBe(80);
    expect(getDiscountPercent(p)).toBe(20);
  });

  it('ignores a discountPrice that is not lower than price', () => {
    expect(getFinalPrice({ price: 100, discountPrice: 100 })).toBe(100);
    expect(getFinalPrice({ price: 100, discountPrice: 120 })).toBe(100);
    expect(getDiscountPercent({ price: 100, discountPrice: 100 })).toBe(0);
  });
});