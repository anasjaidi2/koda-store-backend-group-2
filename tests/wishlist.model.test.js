import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import Wishlist from '../models/Wishlist.model.js';

test('should create a wishlist with user and product references', () => {
    const userId = new mongoose.Types.ObjectId();
    const productId = new mongoose.Types.ObjectId();

    const wishlist = new Wishlist({
        user: userId,
        products: [productId]
    });

    assert.equal(wishlist.user.toString(), userId.toString());
    assert.equal(wishlist.products.length, 1);
    assert.equal(wishlist.products[0].toString(), productId.toString());
});

test('should require a user for every wishlist', () => {
    const wishlist = new Wishlist({
        products: []
    });

    const error = wishlist.validateSync();

    assert.ok(error);
    assert.equal(error.errors.user.kind, 'required');
});

test('should allow only one wishlist per user', () => {
    const userPath = Wishlist.schema.path('user');

    assert.equal(userPath.options.unique, true);
});

test('should reference Product model in products field', () => {
    const productsPath = Wishlist.schema.path('products');

    assert.equal(productsPath.caster.options.ref, 'Product');
});