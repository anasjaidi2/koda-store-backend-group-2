
import test from 'node:test';
import assert from 'node:assert/strict';
import Product from '../models/Product.js';
import { reserveStock, releaseStock } from '../utils/stock.js';

const fakeProduct = {
  _id: 'product-123',
  stock: 8
};

const mockExists = (t, result) => {
  t.mock.method(Product, 'exists', () => ({
    session: async () => result
  }));
};

test('reserveStock', async (t) => {
  await t.test('reserves stock when enough quantity is available', async (t) => {
    const findOneAndUpdate = t.mock.method(
      Product,
      'findOneAndUpdate',
      async () => fakeProduct
    );

    const result = await reserveStock('product-123', 2);

    assert.equal(result, fakeProduct);
    assert.deepEqual(findOneAndUpdate.mock.calls[0].arguments[0], {
      _id: 'product-123',
      stock: { $gte: 2 }
    });
    assert.deepEqual(findOneAndUpdate.mock.calls[0].arguments[1], {
      $inc: { stock: -2 }
    });
    assert.deepEqual(findOneAndUpdate.mock.calls[0].arguments[2], {
      new: true,
      runValidators: true
    });
  });

  await t.test('rejects when stock is insufficient', async (t) => {
    t.mock.method(Product, 'findOneAndUpdate', async () => null);
    mockExists(t, fakeProduct);

    await assert.rejects(
      reserveStock('product-123', 10),
      (error) =>
        error.message === 'Insufficient stock' &&
        error.statusCode === 400
    );
  });

  await t.test('rejects when product does not exist', async (t) => {
    t.mock.method(Product, 'findOneAndUpdate', async () => null);
    mockExists(t, null);

    await assert.rejects(
      reserveStock('missing-product', 2),
      (error) =>
        error.message === 'Product not found' &&
        error.statusCode === 404
    );
  });

  await t.test('rejects invalid quantities', async (t) => {
    const findOneAndUpdate = t.mock.method(
      Product,
      'findOneAndUpdate',
      async () => fakeProduct
    );

    for (const quantity of [0, -1, 1.5, '2', null]) {
      await assert.rejects(
        reserveStock('product-123', quantity),
        (error) =>
          error.message === 'Quantity must be a positive integer' &&
          error.statusCode === 400
      );
    }

    assert.equal(findOneAndUpdate.mock.callCount(), 0);
  });

  await t.test('passes the transaction session to MongoDB', async (t) => {
    const session = { id: 'test-session' };

    const findOneAndUpdate = t.mock.method(
      Product,
      'findOneAndUpdate',
      async () => fakeProduct
    );

    await reserveStock('product-123', 2, session);

    assert.equal(
      findOneAndUpdate.mock.calls[0].arguments[2].session,
      session
    );
  });
});

test('releaseStock', async (t) => {
  await t.test('returns reserved quantity to stock', async (t) => {
    const findOneAndUpdate = t.mock.method(
      Product,
      'findOneAndUpdate',
      async () => fakeProduct
    );

    const result = await releaseStock('product-123', 3);

    assert.equal(result, fakeProduct);
    assert.deepEqual(findOneAndUpdate.mock.calls[0].arguments[0], {
      _id: 'product-123'
    });
    assert.deepEqual(findOneAndUpdate.mock.calls[0].arguments[1], {
      $inc: { stock: 3 }
    });
  });

  await t.test('rejects when product does not exist', async (t) => {
    t.mock.method(Product, 'findOneAndUpdate', async () => null);

    await assert.rejects(
      releaseStock('missing-product', 2),
      (error) =>
        error.message === 'Product not found' &&
        error.statusCode === 404
    );
  });

  await t.test('rejects invalid quantities', async (t) => {
    const findOneAndUpdate = t.mock.method(
      Product,
      'findOneAndUpdate',
      async () => fakeProduct
    );

    for (const quantity of [0, -1, 1.5, '2', null]) {
      await assert.rejects(
        releaseStock('product-123', quantity),
        (error) =>
          error.message === 'Quantity must be a positive integer' &&
          error.statusCode === 400
      );
    }

    assert.equal(findOneAndUpdate.mock.callCount(), 0);
  });

  await t.test('passes the transaction session to MongoDB', async (t) => {
    const session = { id: 'test-session' };

    const findOneAndUpdate = t.mock.method(
      Product,
      'findOneAndUpdate',
      async () => fakeProduct
    );

    await releaseStock('product-123', 2, session);

    assert.equal(
      findOneAndUpdate.mock.calls[0].arguments[2].session,
      session
    );
  });
});
