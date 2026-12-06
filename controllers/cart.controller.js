
import mongoose from 'mongoose';
import Cart from '../models/Cart.model.js';
import Product from '../models/Product.js';
import { getFinalPrice } from '../utils/pricing.js';
import { reserveStock, releaseStock } from '../utils/stock.js';
const COUPONS = {
    SAVE10: { discountType: 'percentage', discountValue: 10 },
    SAVE20: { discountType: 'percentage', discountValue: 20 },
    SAVE50: { discountType: 'percentage', discountValue: 50 },
    SAVE80: { discountType: 'percentage', discountValue: 80 },
    OFF50: { discountType: 'fixed', discountValue: 50 }
};

// Get the user's cart or create one if it doesn't exist.
const getOrCreateCart = async (userId) => {
    let cart = await Cart.findOne({ user: userId });

    if (cart) return cart;

    try {
        cart = await Cart.create({ user: userId, items: [] });
        return cart;
    } catch (error) {
        // Handle two requests trying to create the same cart.
        if (error.code === 11000) {
            return Cart.findOne({ user: userId });
        }
        throw error;
    }
};

const sendError = (res, error) => {
    const status = error.statusCode || 500;

    return res.status(status).json({
        error: {
            code: status === 500 ? 'INTERNAL_SERVER_ERROR' : 'CART_ERROR',
            message: status === 500 ? 'Something went wrong' : error.message
        }
    });
};

const isValidId = (id) => mongoose.isValidObjectId(id);

// get cart
export const getCart = async (req, res) => {
    try {
        const cart = await getOrCreateCart(req.user._id);
        return res.status(200).json({ cart });
    } catch (error) {
        return sendError(res, error);
    }
};

// add item
export const addItem = async (req, res) => {
    let reservedQuantity = 0;
    let productId;

    try {
        const { productId: requestedProductId, quantity = 1 } = req.body;

        if (!isValidId(requestedProductId)) {
            return res.status(400).json({
                error: { code: 'INVALID_PRODUCT_ID', message: 'Invalid product ID' }
            });
        }

        if (!Number.isInteger(quantity) || quantity < 1) {
            return res.status(400).json({
                error: { code: 'INVALID_QUANTITY', message: 'Quantity must be a positive integer' }
            });
        }

        productId = requestedProductId;

        const product = await Product.findOne({
            _id: productId,
            isActive: true
        });

        if (!product) {
            return res.status(404).json({
                error: { code: 'PRODUCT_NOT_FOUND', message: 'Product not found or inactive' }
            });
        }

        const cart = await getOrCreateCart(req.user._id);
        const existingItem = cart.items.find(
            item => item.product.toString() === productId
        );

        await reserveStock(productId, quantity);
        reservedQuantity = quantity;

        if (existingItem) {
            existingItem.quantity += quantity;
        } else {
            cart.items.push({
                product: product._id,
                name: product.name,
                image: product.images?.[0]?.url || '',
                price: getFinalPrice(product),
                quantity
            });
        }

        await cart.save();

        return res.status(200).json({
            message: 'Item added to cart successfully',
            cart
        });
    } catch (error) {
        // Restore stock if saving the cart failed.
        if (reservedQuantity > 0 && productId) {
            try {
                await releaseStock(productId, reservedQuantity);
            } catch (rollbackError) {
                console.error('Stock rollback failed:', rollbackError.message);
            }
        }

        return sendError(res, error);
    }
};


// update item quantity
export const updateItemQuantity = async (req, res) => {
    let session;

    try {
        const productId = req.params.productId;
        const { quantity } = req.body;

        if (!isValidId(productId)) {
            return res.status(400).json({
                error: {
                    code: 'INVALID_PRODUCT_ID',
                    message: 'Invalid product ID'
                }
            });
        }

        if (!Number.isInteger(quantity) || quantity < 1) {
            return res.status(400).json({
                error: {
                    code: 'INVALID_QUANTITY',
                    message: 'Quantity must be a positive integer'
                }
            });
        }

        session = await mongoose.startSession();

        let updatedCart;

        await session.withTransaction(async () => {
            // Always read the latest cart inside the transaction.
            const cart = await Cart.findOne({
                user: req.user._id
            }).session(session);

            if (!cart) {
                const error = new Error('Cart not found');
                error.statusCode = 404;
                error.code = 'CART_NOT_FOUND';
                throw error;
            }

            const item = cart.items.find(
                item => item.product.toString() === productId
            );

            if (!item) {
                const error = new Error('Item not found in cart');
                error.statusCode = 404;
                error.code = 'ITEM_NOT_FOUND';
                throw error;
            }

            const difference = quantity - item.quantity;

            if (difference > 0) {
                await reserveStock(productId, difference, session);
            } else if (difference < 0) {
                await releaseStock(
                    productId,
                    Math.abs(difference),
                    session
                );
            }

            item.quantity = quantity;

            await cart.save({ session });

            updatedCart = cart;
        });

        return res.status(200).json({
            message: 'Cart item quantity updated successfully',
            cart: updatedCart
        });

    } catch (error) {
        return sendError(res, error);
    } finally {
        if (session) {
            await session.endSession();
        }
    }
};

// Delete item
export const removeItem = async (req, res) => {
    let releasedQuantity = 0;
    let productId;

    try {
        productId = req.params.productId;

        if (!isValidId(productId)) {
            return res.status(400).json({
                error: { code: 'INVALID_PRODUCT_ID', message: 'Invalid product ID' }
            });
        }

        const cart = await Cart.findOne({ user: req.user._id });

        if (!cart) {
            return res.status(404).json({
                error: { code: 'CART_NOT_FOUND', message: 'Cart not found' }
            });
        }

        const itemIndex = cart.items.findIndex(
            item => item.product.toString() === productId
        );

        if (itemIndex === -1) {
            return res.status(404).json({
                error: { code: 'ITEM_NOT_FOUND', message: 'Item not found in cart' }
            });
        }

        const item = cart.items[itemIndex];

        await releaseStock(productId, item.quantity);
        releasedQuantity = item.quantity;

        cart.items.splice(itemIndex, 1);
        await cart.save();

        return res.status(200).json({
            message: 'Item removed from cart successfully',
            cart
        });
    } catch (error) {
        if (releasedQuantity > 0 && productId) {
            try {
                await reserveStock(productId, releasedQuantity);
            } catch (rollbackError) {
                console.error('Stock rollback failed:', rollbackError.message);
            }
        }

        return sendError(res, error);
    }
};

// delete cart
export const clearCart = async (req, res) => {
    const releasedItems = [];

    try {
        const cart = await Cart.findOne({ user: req.user._id });

        if (!cart) {
            return res.status(200).json({
                message: 'Cart is already empty',
                cart: null
            });
        }

        for (const item of cart.items) {
            await releaseStock(item.product, item.quantity);
            releasedItems.push({
                productId: item.product,
                quantity: item.quantity
            });
        }

        cart.items = [];
        await cart.save();

        return res.status(200).json({
            message: 'Cart cleared successfully',
            cart
        });
    } catch (error) {
        // Restore previously released stock if clearing the cart failed.
        for (const item of releasedItems) {
            try {
                await reserveStock(item.productId, item.quantity);
            } catch (rollbackError) {
                console.error('Stock rollback failed:', rollbackError.message);
            }
        }

        return sendError(res, error);
    }
};
// Apply coupon
export const applyCoupon = async (req, res) => {
    try {
        const { code } = req.body;

        if (!code || typeof code !== 'string') {
            return res.status(400).json({
                error: {
                    code: 'INVALID_COUPON',
                    message: 'Please provide a valid coupon code'
                }
            });
        }

        const normalizedCode = code.trim().toUpperCase();

        if (!Object.hasOwn(COUPONS, normalizedCode)) {

            return res.status(400).json({
                error: {
                    code: 'INVALID_COUPON',
                    message: 'Invalid or unsupported coupon code'
                }
            });
        }
        const couponDetails = COUPONS[normalizedCode];

        const cart = await getOrCreateCart(req.user._id);

        cart.coupon = {
            code: normalizedCode,
            ...couponDetails
        };

        await cart.save();

        return res.status(200).json({
            message: 'Coupon applied successfully',
            cart
        });

    } catch (error) {
        return sendError(res, error);
    }
};


// Remove coupon
export const removeCoupon = async (req, res) => {
    try {
        const cart = await Cart.findOne({ user: req.user._id });

        if (!cart) {
            return res.status(404).json({
                error: {
                    code: 'CART_NOT_FOUND',
                    message: 'Cart not found'
                }
            });
        }

        cart.coupon = undefined;
        await cart.save();

        return res.status(200).json({
            message: 'Coupon removed successfully',
            cart
        });

    } catch (error) {
        return sendError(res, error);
    }
};