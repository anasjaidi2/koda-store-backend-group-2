
import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';

import {
  updateItemQuantity,
  applyCoupon,
  removeCoupon
} from '../controllers/cart.controller.js';
import Cart from '../models/Cart.model.js';
import Product from '../models/Product.js';

import {
  getCart,
  addItem,
  removeItem,
  clearCart
} from '../controllers/cart.controller.js';

const USER_ID = '507f1f77bcf86cd799439012';
const PRODUCT_ID = '507f1f77bcf86cd799439011';

const createResponse = () => {
  const res = {
    statusCode: 200,
    body: null,

    status(code) {
      this.statusCode = code;
      return this;
    },

    json(data) {
      this.body = data;
      return this;
    }
  };

  return res;
};

const createCart = (items = []) => ({
  user: USER_ID,
  items,
  save: async function () {
    return this;
  }
});

const createProduct = () => ({
  _id: PRODUCT_ID,
  name: 'Test Product',
  price: 200,
  discountPrice: 150,
  stock: 10,
  isActive: true,
  images: [{ url: 'test-image.jpg' }]
});

const mockCartTransaction = (t, cart) => {
  const session = {
    withTransaction: async (callback) => callback(),
    endSession: async () => {},
  };
  t.mock.method(mongoose, 'startSession', async () => session);
  t.mock.method(Cart, 'findOne', () => ({
    then: (resolve) => Promise.resolve(cart).then(resolve),
    session: async () => cart,
  }));
};

test('getCart', async (t) => {
  await t.test('returns the current user cart', async (t) => {
    const cart = createCart();

    t.mock.method(Cart, 'findOne', async () => cart);

    const req = {
      user: { _id: USER_ID }
    };

    const res = createResponse();

    await getCart(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.cart, cart);
  });
});

test('addItem', async (t) => {
  await t.test('adds a product and reserves its stock', async (t) => {
    const cart = createCart();
    const product = createProduct();

    t.mock.method(Product, 'findOne', () => ({ session: async () => product }));
    mockCartTransaction(t, cart);

    const stockUpdate = t.mock.method(
      Product,
      'findOneAndUpdate',
      async () => product
    );

    const req = {
      user: { _id: USER_ID },
      body: {
        productId: PRODUCT_ID,
        quantity: 2
      }
    };

    const res = createResponse();

    await addItem(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(cart.items.length, 1);
    assert.equal(cart.items[0].quantity, 2);
    assert.equal(cart.items[0].price, 150);
    assert.equal(cart.items[0].name, 'Test Product');

    assert.deepEqual(
      stockUpdate.mock.calls[0].arguments[1],
      { $inc: { stock: -2 } }
    );
  });

  await t.test('increases quantity when product already exists in cart', async (t) => {
    const cart = createCart([
      {
        product: PRODUCT_ID,
        name: 'Test Product',
        price: 150,
        image: 'test-image.jpg',
        quantity: 1
      }
    ]);

    const product = createProduct();

    t.mock.method(Product, 'findOne', () => ({ session: async () => product }));
    mockCartTransaction(t, cart);

    t.mock.method(
      Product,
      'findOneAndUpdate',
      async () => product
    );

    const req = {
      user: { _id: USER_ID },
      body: {
        productId: PRODUCT_ID,
        quantity: 2
      }
    };

    const res = createResponse();

    await addItem(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(cart.items.length, 1);
    assert.equal(cart.items[0].quantity, 3);
  });
});

test('removeItem', async (t) => {
  await t.test('removes item and releases its stock', async (t) => {
    const cart = createCart([
      {
        product: PRODUCT_ID,
        name: 'Test Product',
        price: 150,
        quantity: 3
      }
    ]);

    mockCartTransaction(t, cart);

    const stockUpdate = t.mock.method(
      Product,
      'findOneAndUpdate',
      async () => createProduct()
    );

    const req = {
      user: { _id: USER_ID },
      params: { productId: PRODUCT_ID }
    };

    const res = createResponse();

    await removeItem(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(cart.items.length, 0);

    assert.deepEqual(
      stockUpdate.mock.calls[0].arguments[1],
      { $inc: { stock: 3 } }
    );
  });
});

test('clearCart', async (t) => {
  await t.test('clears all items and releases their stock', async (t) => {
    const PRODUCT_ID_2 = '507f1f77bcf86cd799439013';

    const cart = createCart([
      {
        product: PRODUCT_ID,
        name: 'Product 1',
        price: 100,
        quantity: 2
      },
      {
        product: PRODUCT_ID_2,
        name: 'Product 2',
        price: 200,
        quantity: 3
      }
    ]);

    mockCartTransaction(t, cart);

    const stockUpdate = t.mock.method(
      Product,
      'findOneAndUpdate',
      async () => createProduct()
    );

    const req = {
      user: { _id: USER_ID }
    };

    const res = createResponse();

    await clearCart(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(cart.items.length, 0);

    assert.equal(stockUpdate.mock.callCount(), 2);

    assert.deepEqual(
      stockUpdate.mock.calls[0].arguments[1],
      { $inc: { stock: 2 } }
    );

    assert.deepEqual(
      stockUpdate.mock.calls[1].arguments[1],
      { $inc: { stock: 3 } }
    );
  });
});

test('updateItemQuantity', async (t) => {
  const createSession = () => ({
    withTransaction: async (callback) => callback(),
    endSession: async () => {}
  });

  const setup = (t, cart) => {
    const session = createSession();

    t.mock.method(mongoose, 'startSession', async () => session);

    t.mock.method(Cart, 'findOne', () => ({
      session: async () => cart
    }));

    const stockUpdate = t.mock.method(
      Product,
      'findOneAndUpdate',
      async () => createProduct()
    );

    return stockUpdate;
  };

  await t.test('reserves only the difference when quantity increases', async (t) => {
    const cart = createCart([
      {
        product: PRODUCT_ID,
        name: 'Test Product',
        price: 150,
        quantity: 1
      }
    ]);

    const stockUpdate = setup(t, cart);

    const req = {
      user: { _id: USER_ID },
      params: { productId: PRODUCT_ID },
      body: { quantity: 3 }
    };

    const res = createResponse();

    await updateItemQuantity(req, res);

    assert.equal(cart.items[0].quantity, 3);
    assert.equal(stockUpdate.mock.callCount(), 1);

    assert.deepEqual(
      stockUpdate.mock.calls[0].arguments[1],
      { $inc: { stock: -2 } }
    );
  });

  await t.test('releases only the difference when quantity decreases', async (t) => {
    const cart = createCart([
      {
        product: PRODUCT_ID,
        name: 'Test Product',
        price: 150,
        quantity: 5
      }
    ]);

    const stockUpdate = setup(t, cart);

    const req = {
      user: { _id: USER_ID },
      params: { productId: PRODUCT_ID },
      body: { quantity: 2 }
    };

    const res = createResponse();

    await updateItemQuantity(req, res);

    assert.equal(cart.items[0].quantity, 2);
    assert.equal(stockUpdate.mock.callCount(), 1);

    assert.deepEqual(
      stockUpdate.mock.calls[0].arguments[1],
      { $inc: { stock: 3 } }
    );
  });

  await t.test('does not change stock when quantity stays the same', async (t) => {
    const cart = createCart([
      {
        product: PRODUCT_ID,
        name: 'Test Product',
        price: 150,
        quantity: 2
      }
    ]);

    const stockUpdate = setup(t, cart);

    const req = {
      user: { _id: USER_ID },
      params: { productId: PRODUCT_ID },
      body: { quantity: 2 }
    };

    const res = createResponse();

    await updateItemQuantity(req, res);

    assert.equal(cart.items[0].quantity, 2);
    assert.equal(stockUpdate.mock.callCount(), 0);
  });

  await t.test('rejects invalid quantities without starting a transaction', async (t) => {
    const startSession = t.mock.method(
      mongoose,
      'startSession',
      async () => createSession()
    );

    for (const quantity of [0, -1, 1.5, '2', null]) {
      const req = {
        user: { _id: USER_ID },
        params: { productId: PRODUCT_ID },
        body: { quantity }
      };

      const res = createResponse();

      await updateItemQuantity(req, res);

      assert.equal(res.statusCode, 400);
      assert.equal(res.body.error.code, 'INVALID_QUANTITY');
    }

    assert.equal(startSession.mock.callCount(), 0);
  });

  await t.test('returns 404 when cart does not exist', async (t) => {
    setup(t, null);

    const req = {
      user: { _id: USER_ID },
      params: { productId: PRODUCT_ID },
      body: { quantity: 2 }
    };

    const res = createResponse();

    await updateItemQuantity(req, res);

    assert.equal(res.statusCode, 404);
  });

  await t.test('returns 404 when item does not exist in cart', async (t) => {
    const cart = createCart([]);

    const stockUpdate = setup(t, cart);

    const req = {
      user: { _id: USER_ID },
      params: { productId: PRODUCT_ID },
      body: { quantity: 2 }
    };

    const res = createResponse();

    await updateItemQuantity(req, res);

    assert.equal(res.statusCode, 404);
    assert.equal(stockUpdate.mock.callCount(), 0);
  });
});

test('applyCoupon', async (t) => {
  await t.test('applies a valid coupon and normalizes its code', async (t) => {
    const cart = createCart();

    t.mock.method(Cart, 'findOne', async () => cart);

    const req = {
      user: { _id: USER_ID },
      body: { code: ' save10 ' }
    };

    const res = createResponse();

    await applyCoupon(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(cart.coupon.code, 'SAVE10');
    assert.equal(cart.coupon.discountType, 'percentage');
    assert.equal(cart.coupon.discountValue, 10);
  });

  await t.test('rejects an unsupported coupon', async (t) => {
    const findOne = t.mock.method(
      Cart,
      'findOne',
      async () => createCart()
    );

    const req = {
      user: { _id: USER_ID },
      body: { code: 'INVALID' }
    };

    const res = createResponse();

    await applyCoupon(req, res);

    assert.equal(res.statusCode, 400);
    assert.equal(res.body.error.code, 'INVALID_COUPON');
    assert.equal(findOne.mock.callCount(), 0);
  });

  await t.test('rejects an empty coupon code', async (t) => {
    const req = {
      user: { _id: USER_ID },
      body: { code: '' }
    };

    const res = createResponse();

    await applyCoupon(req, res);

    assert.equal(res.statusCode, 400);
    assert.equal(res.body.error.code, 'INVALID_COUPON');
  });
});

test('removeCoupon', async (t) => {
  await t.test('removes the applied coupon', async (t) => {
    const cart = createCart();
    cart.coupon = {
      code: 'SAVE10',
      discountType: 'percentage',
      discountValue: 10
    };

    t.mock.method(Cart, 'findOne', async () => cart);

    const req = {
      user: { _id: USER_ID }
    };

    const res = createResponse();

    await removeCoupon(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(cart.coupon, undefined);
  });

  await t.test('returns 404 when cart does not exist', async (t) => {
    t.mock.method(Cart, 'findOne', async () => null);

    const req = {
      user: { _id: USER_ID }
    };

    const res = createResponse();

    await removeCoupon(req, res);

    assert.equal(res.statusCode, 404);
    assert.equal(res.body.error.code, 'CART_NOT_FOUND');
  });
});
