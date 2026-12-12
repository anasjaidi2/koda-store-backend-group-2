
import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import http from 'node:http';

import app from '../app.js';
import User from '../models/User.model.js';
import Wishlist from '../models/Wishlist.model.js';
import Product from '../models/Product.js';
import Category from '../models/Category.js';

const testEmails = [
    'wishlist_controller_test@gmail.com',
    'wishlist_products_test@gmail.com',
    'wishlist_add_test@gmail.com',
    'wishlist_remove_test@gmail.com',
    'wishlist_clear_test@gmail.com',
    'wishlist_owner1_test@gmail.com',
    'wishlist_owner2_test@gmail.com'
];

const testCategoryNames = [
    'Wishlist Test Category',
    'Wishlist Add Category',
    'Wishlist Remove Category',
    'Wishlist Clear Category',
    'Wishlist Ownership Category'
];

test.before(async () => {
    await mongoose.connect(
        process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/kodaStore_test'
    );

    const userIds = await User.find({
        email: { $in: testEmails }
    }).distinct('_id');

    await Wishlist.deleteMany({ user: { $in: userIds } });
    await Product.deleteMany({ createdBy: { $in: userIds } });
    await User.deleteMany({ email: { $in: testEmails } });

    await Category.deleteMany({
        name: { $in: testCategoryNames }
    });
});

test.after(async () => {
    const userIds = await User.find({
        email: { $in: testEmails }
    }).distinct('_id');

    await Wishlist.deleteMany({ user: { $in: userIds } });
    await Product.deleteMany({ createdBy: { $in: userIds } });
    await User.deleteMany({ email: { $in: testEmails } });

    await Category.deleteMany({
        name: { $in: testCategoryNames }
    });

    await mongoose.disconnect();
});

// Test 1: Get an empty wishlist
test('GET /api/v1/wishlists/my returns empty products when wishlist does not exist', async () => {
    const user = await User.create({
        isVerified: true,
        username: 'Wishlist Test',
        email: 'wishlist_controller_test@gmail.com',
        password: 'Password123!'
    });

    const token = await user.generateToken();
    const server = http.createServer(app).listen(0);

    try {
        const response = await fetch(
            `http://127.0.0.1:${server.address().port}/api/v1/wishlists/my`,
            {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        );

        assert.equal(response.status, 200);

        const body = await response.json();

        assert.deepEqual(body, {
            data: {
                products: []
            }
        });

    } finally {
        server.close();
    }
});

// Test 2: Get a wishlist containing saved products
test('GET /api/v1/wishlists/my returns saved products', async () => {
    const user = await User.create({
        isVerified: true,
        username: 'Wishlist Products Test',
        email: 'wishlist_products_test@gmail.com',
        password: 'Password123!'
    });

    const category = await Category.create({
        name: testCategoryNames[0]
    });

    const product = await Product.create({
        name: 'Wishlist Test Product',
        shortDescription: 'Test product',
        description: 'Product used for wishlist testing',
        price: 100,
        images: [{
            public_id: 'wishlist-test-image',
            url: 'https://example.com/image.jpg'
        }],
        category: category._id,
        createdBy: user._id
    });

    await Wishlist.create({
        user: user._id,
        products: [product._id]
    });

    const token = await user.generateToken();
    const server = http.createServer(app).listen(0);

    try {
        const response = await fetch(
            `http://127.0.0.1:${server.address().port}/api/v1/wishlists/my`,
            {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        );

        assert.equal(response.status, 200);

        const body = await response.json();

        assert.equal(body.data.products.length, 1);
        assert.equal(body.data.products[0]._id, product._id.toString());
        assert.equal(body.data.products[0].name, 'Wishlist Test Product');

    } finally {
        server.close();
    }
});


// Test 3: Add a product to wishlist and prevent duplicates
test('POST /api/v1/wishlists/add/:productId adds product without duplicates', async () => {
    const user = await User.create({
        isVerified: true,
        username: 'Wishlist Add Test',
        email: 'wishlist_add_test@gmail.com',
        password: 'Password123!'
    });

    const category = await Category.create({
        name: testCategoryNames[1]
    });

    const product = await Product.create({
        name: 'Wishlist Add Product',
        shortDescription: 'Test product',
        description: 'Product used for add testing',
        price: 150,
        images: [{
            public_id: 'wishlist-add-image',
            url: 'https://example.com/add-image.jpg'
        }],
        category: category._id,
        createdBy: user._id
    });

    const token = await user.generateToken();
    const server = http.createServer(app).listen(0);

    try {
        // First request: Add the product
        const response = await fetch(
            `http://127.0.0.1:${server.address().port}/api/v1/wishlists/add/${product._id}`,
            {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        );

        assert.equal(response.status, 200);

        const body = await response.json();

        assert.equal(body.data.products.length, 1);
        assert.equal(body.data.products[0]._id, product._id.toString());
        assert.equal(body.data.products[0].name, 'Wishlist Add Product');

        // Second request: Try adding the same product again
        const secondResponse = await fetch(
            `http://127.0.0.1:${server.address().port}/api/v1/wishlists/add/${product._id}`,
            {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        );

        assert.equal(secondResponse.status, 200);

        const secondBody = await secondResponse.json();

        // Product should still exist only once
        assert.equal(secondBody.data.products.length, 1);

    } finally {
        server.close();
    }
});


// Test 4: Remove a product from wishlist
test('DELETE /api/v1/wishlists/remove/:productId removes the selected product', async () => {
    const user = await User.create({
        isVerified: true,
        username: 'Wishlist Remove Test',
        email: 'wishlist_remove_test@gmail.com',
        password: 'Password123!'
    });

    const category = await Category.create({
        name: 'Wishlist Remove Category'
    });

    const product1 = await Product.create({
        name: 'Wishlist Remove Product 1',
        shortDescription: 'Test product 1',
        description: 'First product used for remove testing',
        price: 100,
        images: [{
            public_id: 'wishlist-remove-image-1',
            url: 'https://example.com/remove-image-1.jpg'
        }],
        category: category._id,
        createdBy: user._id
    });

    const product2 = await Product.create({
        name: 'Wishlist Remove Product 2',
        shortDescription: 'Test product 2',
        description: 'Second product used for remove testing',
        price: 200,
        images: [{
            public_id: 'wishlist-remove-image-2',
            url: 'https://example.com/remove-image-2.jpg'
        }],
        category: category._id,
        createdBy: user._id
    });

    await Wishlist.create({
        user: user._id,
        products: [product1._id, product2._id]
    });

    const token = await user.generateToken();
    const server = http.createServer(app).listen(0);

    try {
        const response = await fetch(
            `http://127.0.0.1:${server.address().port}/api/v1/wishlists/remove/${product1._id}`,
            {
                method: 'DELETE',
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        );

        assert.equal(response.status, 200);

        const body = await response.json();

        assert.equal(body.data.products.length, 1);
        assert.equal(
            body.data.products[0]._id,
            product2._id.toString()
        );

    } finally {
        server.close();
    }
});


// Test 5: Clear all products from wishlist
test('DELETE /api/v1/wishlists/clear removes all products', async () => {
    const user = await User.create({
        isVerified: true,
        username: 'Wishlist Clear Test',
        email: 'wishlist_clear_test@gmail.com',
        password: 'Password123!'
    });

    const category = await Category.create({
        name: 'Wishlist Clear Category'
    });

    const product = await Product.create({
        name: 'Wishlist Clear Product',
        shortDescription: 'Test product',
        description: 'Product used for clear testing',
        price: 100,
        images: [{
            public_id: 'wishlist-clear-image',
            url: 'https://example.com/clear-image.jpg'
        }],
        category: category._id,
        createdBy: user._id
    });

    await Wishlist.create({
        user: user._id,
        products: [product._id]
    });

    const token = await user.generateToken();
    const server = http.createServer(app).listen(0);

    try {
        const response = await fetch(
            `http://127.0.0.1:${server.address().port}/api/v1/wishlists/clear`,
            {
                method: 'DELETE',
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        );

        assert.equal(response.status, 200);

        const body = await response.json();

        assert.equal(body.data.products.length, 0);

    } finally {
        server.close();
    }
});

test('GET /api/v1/wishlists/my rejects unauthenticated users', async () => {
    const server = http.createServer(app).listen(0);

    try {
        const response = await fetch(
            `http://127.0.0.1:${server.address().port}/api/v1/wishlists/my`
        );

        assert.equal(response.status, 401);

    } finally {
        server.close();
    }
});


test('GET /api/v1/wishlists/my returns only the logged-in user wishlist', async () => {
    const user1 = await User.create({
        isVerified: true,
        username: 'Wishlist Owner 1',
        email: 'wishlist_owner1_test@gmail.com',
        password: 'Password123!'
    });

    const user2 = await User.create({
        isVerified: true,
        username: 'Wishlist Owner 2',
        email: 'wishlist_owner2_test@gmail.com',
        password: 'Password123!'
    });

    const category = await Category.create({
        name: 'Wishlist Ownership Category'
    });

    const product1 = await Product.create({
        name: 'Owner 1 Product',
        shortDescription: 'Test product',
        description: 'Product belonging to owner 1',
        price: 100,
        images: [{
            public_id: 'owner-1-image',
            url: 'https://example.com/owner-1.jpg'
        }],
        category: category._id,
        createdBy: user1._id
    });

    const product2 = await Product.create({
        name: 'Owner 2 Product',
        shortDescription: 'Test product',
        description: 'Product belonging to owner 2',
        price: 200,
        images: [{
            public_id: 'owner-2-image',
            url: 'https://example.com/owner-2.jpg'
        }],
        category: category._id,
        createdBy: user2._id
    });

    await Wishlist.create({
        user: user1._id,
        products: [product1._id]
    });

    await Wishlist.create({
        user: user2._id,
        products: [product2._id]
    });

    const token1 = await user1.generateToken();
    const token2 = await user2.generateToken();

    const server = http.createServer(app).listen(0);

    try {
        // User 1 requests their wishlist
        const response1 = await fetch(
            `http://127.0.0.1:${server.address().port}/api/v1/wishlists/my`,
            {
                headers: {
                    Authorization: `Bearer ${token1}`
                }
            }
        );

        assert.equal(response1.status, 200);

        const body1 = await response1.json();

        assert.equal(body1.data.products.length, 1);
        assert.equal(
            body1.data.products[0]._id,
            product1._id.toString()
        );

        // User 2 requests their wishlist
        const response2 = await fetch(
            `http://127.0.0.1:${server.address().port}/api/v1/wishlists/my`,
            {
                headers: {
                    Authorization: `Bearer ${token2}`
                }
            }
        );

        assert.equal(response2.status, 200);

        const body2 = await response2.json();

        assert.equal(body2.data.products.length, 1);
        assert.equal(
            body2.data.products[0]._id,
            product2._id.toString()
        );

    } finally {
        server.close();
    }
});

