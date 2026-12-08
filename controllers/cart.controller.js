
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
            code: status === 500 ? 'INTERNAL_SERVER_ERROR' : error.cartCode || 'CART_ERROR',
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

const withStockTransaction = async (mutate) => {
    const session = await mongoose.startSession();
    try {
        return await session.withTransaction(() => mutate(session));
    } finally {
        await session.endSession();
    }
};

const cartError = (statusCode, message, cartCode) =>
    Object.assign(new Error(message), { statusCode, cartCode });

export const addItem = async (req, res) => {
    try {
        const { productId, quantity = 1 } = req.body;

        if (!isValidId(productId)) {
            return res.status(400).json({
                error: { code: 'INVALID_PRODUCT_ID', message: 'Invalid product ID' }
            });
        }

        if (!Number.isInteger(quantity) || quantity < 1) {
            return res.status(400).json({
                error: { code: 'INVALID_QUANTITY', message: 'Quantity must be a positive integer' }
            });
        }

        // Ensure the unique cart exists before entering the stock transaction.
        await getOrCreateCart(req.user._id);
        const cart = await withStockTransaction(async (session) => {
            const product = await Product.findOne({ _id: productId, isActive: true }).session(session);
            if (!product) throw cartError(404, 'Product not found or inactive', 'PRODUCT_NOT_FOUND');

            const currentCart = await Cart.findOne({ user: req.user._id }).session(session);
            const existingItem = currentCart.items.find(
                item => item.product.toString() === product._id.toString()
            );

            await reserveStock(product._id, quantity, session);

            if (existingItem) {
                existingItem.quantity += quantity;
            } else {
                currentCart.items.push({
                    product: product._id,
                    name: product.name,
                    image: product.images?.[0]?.url || '',
                    price: getFinalPrice(product),
                    quantity
                });
            }
            await currentCart.save({ session });
            return currentCart;
        });

        return res.status(200).json({ message: 'Item added to cart successfully', cart });
    } catch (error) {
        return sendError(res, error);
    }
};

// update item quantity
export const updateItemQuantity = async (req, res) => {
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

        const updatedCart = await withStockTransaction(async (session) => {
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
                item => item.product.toString() === productId.toLowerCase()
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

            return cart;
        });

        return res.status(200).json({
            message: 'Cart item quantity updated successfully',
            cart: updatedCart
        });

    } catch (error) {
        return sendError(res, error);
    }
};

const releaseCartStock = async (item, session) => {
    try {
        await releaseStock(item.product, item.quantity, session);
    } catch (error) {
        if (error.statusCode !== 404) throw error;
    }
};

export const removeItem = async (req, res) => {
    try {
        const { productId } = req.params;
        if (!isValidId(productId)) {
            return res.status(400).json({
                error: { code: 'INVALID_PRODUCT_ID', message: 'Invalid product ID' }
            });
        }

        const cart = await withStockTransaction(async (session) => {
            const currentCart = await Cart.findOne({ user: req.user._id }).session(session);
            if (!currentCart) throw cartError(404, 'Cart not found', 'CART_NOT_FOUND');

            const itemIndex = currentCart.items.findIndex(
                item => item.product.toString() === productId.toLowerCase()
            );
            if (itemIndex === -1) throw cartError(404, 'Item not found in cart', 'ITEM_NOT_FOUND');

            const item = currentCart.items[itemIndex];
            await releaseCartStock(item, session);
            currentCart.items.splice(itemIndex, 1);
            await currentCart.save({ session });
            return currentCart;
        });

        return res.status(200).json({ message: 'Item removed from cart successfully', cart });
    } catch (error) {
        return sendError(res, error);
    }
};

export const clearCart = async (req, res) => {
    try {
        const cart = await withStockTransaction(async (session) => {
            const currentCart = await Cart.findOne({ user: req.user._id }).session(session);
            if (!currentCart || currentCart.items.length === 0) return currentCart;

            for (const item of currentCart.items) await releaseCartStock(item, session);
            currentCart.items = [];
            await currentCart.save({ session });
            return currentCart;
        });

        const message = cart ? 'Cart cleared successfully' : 'Cart is already empty';
        return res.status(200).json({ message, cart });
    } catch (error) {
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
