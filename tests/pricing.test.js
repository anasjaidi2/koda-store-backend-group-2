import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { hasDiscount, getFinalPrice, getDiscountPercent } from '../utils/pricing.js';

// قاعدة السعر الفعلي: الخصم صفر أو مش موجود = السعر الأصلي ونسبة الخصم صفر
describe('pricing rule (finalPrice / discountPercent)', () => {
  test('returns the original price when discountPrice is 0 (the product is not free)', () => {
    const p = { price: 100, discountPrice: 0 };
    assert.equal(hasDiscount(p), false);
    assert.equal(getFinalPrice(p), 100);
    assert.equal(getDiscountPercent(p), 0);
  });

  test('returns the original price when discountPrice is missing or null', () => {
    assert.equal(getFinalPrice({ price: 100 }), 100);
    assert.equal(getFinalPrice({ price: 100, discountPrice: null }), 100);
    assert.equal(getDiscountPercent({ price: 100 }), 0);
  });

  test('uses discountPrice when it is greater than 0 and lower than price', () => {
    const p = { price: 100, discountPrice: 80 };
    assert.equal(hasDiscount(p), true);
    assert.equal(getFinalPrice(p), 80);
    assert.equal(getDiscountPercent(p), 20);
  });

  test('ignores a discountPrice that is not lower than price', () => {
    assert.equal(getFinalPrice({ price: 100, discountPrice: 100 }), 100);
    assert.equal(getFinalPrice({ price: 100, discountPrice: 120 }), 100);
    assert.equal(getDiscountPercent({ price: 100, discountPrice: 100 }), 0);
  });
});