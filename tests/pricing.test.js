import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  hasDiscount,
  getFinalPrice,
  getDiscountPercent,
  calculatePricing
} from '../utils/pricing.js';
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


describe('calculatePricing', () => {
  test('calculates subtotal, shipping, VAT and total', () => {
    assert.deepEqual(
      calculatePricing([{ price: 100, quantity: 2 }]),
      {
        subtotal: 200,
        shippingFee: 50,
        tax: 28,
        discountAmount: 0,
        total: 278
      }
    );
  });

  test('applies free shipping when subtotal is 1000', () => {
    const result = calculatePricing([{ price: 1000, quantity: 1 }]);
    assert.equal(result.shippingFee, 0);
    assert.equal(result.tax, 140);
    assert.equal(result.total, 1140);
  });

  test('charges shipping below 1000', () => {
    assert.equal(
      calculatePricing([{ price: 999, quantity: 1 }]).shippingFee,
      50
    );
  });

  test('applies percentage coupon', () => {
    const result = calculatePricing(
      [{ price: 200, quantity: 1 }],
      { discountType: 'percentage', discountValue: 10 }
    );

    assert.equal(result.discountAmount, 20);
    assert.equal(result.total, 258);
  });

  test('applies fixed coupon', () => {
    const result = calculatePricing(
      [{ price: 200, quantity: 1 }],
      { discountType: 'fixed', discountValue: 50 }
    );

    assert.equal(result.discountAmount, 50);
    assert.equal(result.total, 228);
  });

  test('fixed discount cannot exceed subtotal', () => {
    const result = calculatePricing(
      [{ price: 30, quantity: 1 }],
      { discountType: 'fixed', discountValue: 50 }
    );

    assert.equal(result.discountAmount, 30);
    assert.equal(result.total, 54.2);
  });

  test('supports empty cart', () => {
    assert.deepEqual(calculatePricing(), {
      subtotal: 0,
      shippingFee: 50,
      tax: 0,
      discountAmount: 0,
      total: 50
    });
  });

  test('rounds monetary values to two decimals', () => {
    const result = calculatePricing(
      [{ price: 10.25, quantity: 3 }],
      { discountType: 'percentage', discountValue: 10 }
    );

    assert.equal(result.subtotal, 30.75);
    assert.equal(result.tax, 4.31);
    assert.equal(result.discountAmount, 3.08);
assert.equal(result.total, 81.98);  });
});