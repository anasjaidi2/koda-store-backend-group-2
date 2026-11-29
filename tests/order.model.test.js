import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import Order from '../models/Order.model.js';

function buildValidOrderPayload(overrides = {}) {
  return {
    user: new mongoose.Types.ObjectId(),
    items: [
      {
        product: new mongoose.Types.ObjectId(),
        title: 'Koda Hoodie',
        price: 50,
        quantity: 2,
        lineTotal: 100,
      },
    ],
    shippingAddress: {
      fullName: 'Test Customer',
      phone: '0599000000',
      city: 'Ramallah',
      street: 'Al-Irsal St',
      country: 'Palestine',
    },
    subtotal: 100,
    shipping: 10,
    tax: 5,
    discounts: 15,
    finalAmount: 100,
    paymentMethod: 'cash',
    ...overrides,
  };
}

test('creates a valid cash order with snapshots and totals', () => {
  const order = new Order(buildValidOrderPayload());
  const err = order.validateSync();

  assert.equal(err, undefined);
  assert.equal(order.paymentStatus, 'pending');
  assert.equal(order.orderStatus, 'pending');
  assert.equal(order.finalAmount, 100);
  assert.equal(order.items[0].title, 'Koda Hoodie');
});

test('supports stripe payment method and payment status', () => {
  const order = new Order(
    buildValidOrderPayload({
      paymentMethod: 'stripe',
      paymentStatus: 'paid',
      stripeSessionId: 'cs_test_12345',
    })
  );
  const err = order.validateSync();

  assert.equal(err, undefined);
  assert.equal(order.paymentMethod, 'stripe');
  assert.equal(order.paymentStatus, 'paid');
});

test('fails validation when items array is empty', () => {
  const order = new Order(buildValidOrderPayload({ items: [] }));
  const err = order.validateSync();

  assert.ok(err);
  assert.ok(err.errors.items);
});

test('fails validation on invalid paymentMethod or negative finalAmount', () => {
  const invalidMethodOrder = new Order(
    buildValidOrderPayload({ paymentMethod: 'paypal' })
  );
  const methodErr = invalidMethodOrder.validateSync();
  assert.ok(methodErr);
  assert.ok(methodErr.errors.paymentMethod);

  const negativeTotalOrder = new Order(
    buildValidOrderPayload({ finalAmount: -20 })
  );
  const totalErr = negativeTotalOrder.validateSync();
  assert.ok(totalErr);
  assert.ok(totalErr.errors.finalAmount);
});