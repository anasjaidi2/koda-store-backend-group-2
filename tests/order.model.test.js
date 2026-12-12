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
        image: 'https://example.com/hoodie.png',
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
    shippingFee: 10,
    tax: 5,
    discounts: 15,
    totalPrice: 100,
    paymentMethod: 'cash',
    customerNote: 'Call on arrival',
    adminNote: 'Verified address',
    ...overrides,
  };
}

test('creates a valid order with item image, notes, and totalPrice', () => {
  const order = new Order(buildValidOrderPayload());
  const err = order.validateSync();

  assert.equal(err, undefined);
  assert.equal(order.status, 'pending');
  assert.equal(order.paymentStatus, 'pending');
  assert.equal(order.totalPrice, 100);
  assert.equal(order.items[0].image, 'https://example.com/hoodie.png');
  assert.equal(order.customerNote, 'Call on arrival');
  assert.equal(order.adminNote, 'Verified address');
});

test('supports returned status with deliveredAt timestamp', () => {
  const deliveredAt = new Date('2026-11-20T10:00:00Z');
  const order = new Order(
    buildValidOrderPayload({
      status: 'returned',
      paymentMethod: 'stripe',
      paymentStatus: 'refunded',
      deliveredAt,
    })
  );
  const err = order.validateSync();

  assert.equal(err, undefined);
  assert.equal(order.status, 'returned');
  assert.equal(order.paymentStatus, 'refunded');
  assert.deepEqual(order.deliveredAt, deliveredAt);
});

test('supports cancelled status with cancelledAt timestamp', () => {
  const cancelledAt = new Date('2026-11-22T12:00:00Z');
  const order = new Order(
    buildValidOrderPayload({
      status: 'cancelled',
      cancelledAt,
    })
  );
  const err = order.validateSync();

  assert.equal(err, undefined);
  assert.equal(order.status, 'cancelled');
  assert.deepEqual(order.cancelledAt, cancelledAt);
});

test('rejects non-integer quantity such as 1.5', () => {
  const order = new Order(
    buildValidOrderPayload({
      items: [
        {
          product: new mongoose.Types.ObjectId(),
          title: 'Koda Hoodie',
          image: 'https://example.com/hoodie.png',
          price: 50,
          quantity: 1.5,
          lineTotal: 75,
        },
      ],
    })
  );
  const err = order.validateSync();

  assert.ok(err);
  assert.ok(err.errors['items.0.quantity']);
});

test('fails validation when items array is empty or totalPrice is negative', () => {
  const emptyItemsOrder = new Order(buildValidOrderPayload({ items: [] }));
  assert.ok(emptyItemsOrder.validateSync()?.errors?.items);

  const negativeTotalOrder = new Order(
    buildValidOrderPayload({ totalPrice: -10 })
  );
  assert.ok(negativeTotalOrder.validateSync()?.errors?.totalPrice);
});