
import Product from '../models/Product.js';

const validateQuantity = (quantity) => {
    if (!Number.isInteger(quantity) || quantity < 1) {
        const error = new Error('Quantity must be a positive integer');
        error.statusCode = 400;
        throw error;
    }
};

// Reserve stock when an item is added to the cart or its quantity increases.
export const reserveStock = async (productId, quantity, session = null) => {
    validateQuantity(quantity);

    const options = {
        new: true,
        runValidators: true
    };

    if (session) options.session = session;

    const product = await Product.findOneAndUpdate(
        {
            _id: productId,
            stock: { $gte: quantity }
        },
        {
            $inc: { stock: -quantity }
        },
        options
    );

    if (product) return product;

    const exists = await Product.exists({ _id: productId }).session(session);

    if (!exists) {
        const error = new Error('Product not found');
        error.statusCode = 404;
        throw error;
    }

    const error = new Error('Insufficient stock');
    error.statusCode = 400;
    throw error;
};

// Return stock when an item is removed or its quantity decreases.
export const releaseStock = async (productId, quantity, session = null) => {
    validateQuantity(quantity);

    const options = {
        new: true,
        runValidators: true
    };

    if (session) options.session = session;

    const product = await Product.findOneAndUpdate(
        { _id: productId },
        { $inc: { stock: quantity } },
        options
    );

    if (!product) {
        const error = new Error('Product not found');
        error.statusCode = 404;
        throw error;
    }

    return product;
};
