
import test from 'node:test';
import assert from 'node:assert/strict';
import dns from 'node:dns';
import mongoose from 'mongoose';

import Product from '../models/Product.js';
import Cart from '../models/Cart.model.js';
import Category from '../models/Category.js';
import { addItem, clearCart, removeItem, updateItemQuantity } from '../controllers/cart.controller.js';

dns.setServers(['8.8.8.8', '8.8.4.4']);

const createResponse = () => ({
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
});

test('real MongoDB cart concurrency tests', async (t) => {
  const uri = process.env.MONGO_URI;

  assert.ok(uri, 'MONGO_URI environment variable is not set');

  await mongoose.connect(uri);

  let category;
  let product;
  let userId;

  t.after(async () => {
    try {
      if (userId) {
        await Cart.deleteOne({ user: userId });
      }

      if (product) {
        await Product.deleteOne({ _id: product._id });
      }

      if (category) {
        await Category.deleteOne({ _id: category._id });
      }
    } finally {
      await mongoose.disconnect();
    }
  });

  // Protect other databases from accidental test modifications.
  assert.ok(
  ['KodaStore_Habiba_Test', 'kodaStore_test'].includes(
    mongoose.connection.name
  ),
  `Tests must run only against a test database. Actual: ${mongoose.connection.name}`
);

  category = await Category.create({
    name: `Concurrency Test ${new mongoose.Types.ObjectId()}`
  });

  product = await Product.create({
    name: `Concurrency Test Product ${new mongoose.Types.ObjectId()}`,
    shortDescription: 'Test product',
    description: 'Product used for concurrency testing',
    price: 100,
    stock: 5,
    category: category._id,
    createdBy: new mongoose.Types.ObjectId(),
    images: [{
      url: 'https://example.com/test.jpg',
      public_id: 'concurrency-test'
    }]
  });

  userId = new mongoose.Types.ObjectId();

  await Cart.create({
    user: userId,
    items: [
      {
        product: product._id,
        name: product.name,
        image: '',
        price: product.price,
        quantity: 1
      }
    ]
  });

  await t.test(
    'two simultaneous updates from quantity 1 to 2 reserve stock only once',
    async () => {
      const makeRequest = () => ({
        user: { _id: userId },
        params: { productId: product._id.toString() },
        body: { quantity: 2 }
      });

      const response1 = createResponse();
      const response2 = createResponse();

      await Promise.all([
        updateItemQuantity(makeRequest(), response1),
        updateItemQuantity(makeRequest(), response2)
      ]);

      const updatedCart = await Cart.findOne({ user: userId });
      const updatedProduct = await Product.findById(product._id);

      assert.equal(response1.statusCode, 200);
      assert.equal(response2.statusCode, 200);
      assert.equal(updatedCart.items[0].quantity, 2);

      // Only one additional unit should be reserved.
      assert.equal(updatedProduct.stock, 4);
    }
  );

  await t.test(
    'does not update cart when requested quantity exceeds available stock',
    async () => {
      await Product.updateOne(
        { _id: product._id },
        { $set: { stock: 0 } }
      );

      const req = {
        user: { _id: userId },
        params: { productId: product._id.toString() },
        body: { quantity: 3 }
      };

      const res = createResponse();

      await updateItemQuantity(req, res);

      const updatedCart = await Cart.findOne({ user: userId });
      const updatedProduct = await Product.findById(product._id);

      assert.equal(res.statusCode, 400);
      assert.equal(updatedCart.items[0].quantity, 2);
      assert.equal(updatedProduct.stock, 0);
    }
  );

  const removeRequest = () => ({
    user: { _id: userId },
    params: { productId: product._id.toString() },
  });

  await t.test('simultaneous removals release the reserved quantity once', async () => {
    const responses = [createResponse(), createResponse()];
    await Promise.all(responses.map((res) => removeItem(removeRequest(), res)));

    assert.deepEqual(responses.map((res) => res.statusCode).sort(), [200, 404]);
    assert.equal((await Cart.findOne({ user: userId })).items.length, 0);
    assert.equal((await Product.findById(product._id)).stock, 2);
  });

  await t.test('simultaneous additions reserve both units in a single cart line', async () => {
    const req = () => ({ user: { _id: userId }, body: { productId: product._id.toString(), quantity: 1 } });
    const responses = [createResponse(), createResponse()];
    await Promise.all(responses.map((res) => addItem(req(), res)));

    assert.deepEqual(responses.map((res) => res.statusCode), [200, 200]);
    const cart = await Cart.findOne({ user: userId });
    assert.equal(cart.items.length, 1);
    assert.equal(cart.items[0].quantity, 2);
    assert.equal((await Product.findById(product._id)).stock, 0);
  });

  await t.test('clearing the cart while removing an item releases stock once', async () => {
    const clear = createResponse();
    const remove = createResponse();
    await Promise.all([
      clearCart({ user: { _id: userId } }, clear),
      removeItem(removeRequest(), remove),
    ]);

    assert.equal(clear.statusCode, 200);
    assert.ok([200, 404].includes(remove.statusCode));
    assert.equal((await Cart.findOne({ user: userId })).items.length, 0);
    assert.equal((await Product.findById(product._id)).stock, 2);
  });
});
