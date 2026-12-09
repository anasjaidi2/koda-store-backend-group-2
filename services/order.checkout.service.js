import mongoose from 'mongoose';
import Cart from '../models/Cart.model.js';
import Product from '../models/Product.js';
import Order from '../models/Order.model.js';
import { httpError } from '../utils/httpError.js';
import { calculatePricing } from '../utils/pricing.js';
import { createStripeCheckoutSession } from './stripe.service.js';

function buildCheckoutItems(cart, activeIds) {
  return cart.items.map((item) => {
    if (!activeIds.has(String(item.product))) {
      throw httpError(409, 'PRODUCT_UNAVAILABLE', 'A product in the cart is no longer available');
    }
    if (
      !Number.isInteger(item.quantity) ||
      item.quantity < 1 ||
      !Number.isFinite(item.price) ||
      item.price < 0
    ) {
      throw httpError(400, 'INVALID_CART_ITEM', 'Invalid quantity or price in the cart');
    }
    return {
      product: item.product,
      title: item.name,
      image: item.image,
      price: item.price,
      quantity: item.quantity,
      lineTotal: Number((item.price * item.quantity).toFixed(2)),
    };
  });
}

export async function createCashOrderFromCart({ userId, shippingAddress, customerNote }) {
  const session = await mongoose.startSession();

  try {
    return await session.withTransaction(async () => {
      const cart = await Cart.findOne({ user: userId }).session(session);
      if (!cart?.items.length) throw httpError(400, 'EMPTY_CART', 'Cart is empty');

      const activeProducts = await Product.distinct('_id', {
        _id: { $in: cart.items.map((item) => item.product) },
        isActive: true,
      }).session(session);
      const activeIds = new Set(activeProducts.map(String));

      // Cart already reserved these units and recorded their purchase prices.
      const items = buildCheckoutItems(cart, activeIds);

      const { subtotal, shippingFee, tax, discountAmount, total } = calculatePricing(items, cart.coupon);
      const [order] = await Order.create([{
        user: userId,
        items,
        shippingAddress,
        subtotal,
        shippingFee,
        tax,
        discounts: discountAmount,
        totalPrice: total,
        paymentMethod: 'cash',
        customerNote,
      }], { session });

      cart.items = [];
      cart.coupon = undefined;
      await cart.save({ session });

      return order;
    });
  } finally {
    await session.endSession();
  }
}

export async function createStripeOrderFromCart({
  userId,
  customerEmail,
  shippingAddress,
  customerNote,
  successUrl,
  cancelUrl,
}) {
  const session = await mongoose.startSession();
  let createdOrder;

  try {
    createdOrder = await session.withTransaction(async () => {
      const cart = await Cart.findOne({ user: userId }).session(session);
      if (!cart?.items.length) throw httpError(400, 'EMPTY_CART', 'Cart is empty');

      const activeProducts = await Product.distinct('_id', {
        _id: { $in: cart.items.map((item) => item.product) },
        isActive: true,
      }).session(session);
      const activeIds = new Set(activeProducts.map(String));

      // Cart already reserved these units and recorded their purchase prices.
      const items = buildCheckoutItems(cart, activeIds);

      const { subtotal, shippingFee, tax, discountAmount, total } = calculatePricing(items, cart.coupon);
      const [order] = await Order.create([{
        user: userId,
        items,
        shippingAddress,
        subtotal,
        shippingFee,
        tax,
        discounts: discountAmount,
        totalPrice: total,
        paymentMethod: 'stripe',
        paymentStatus: 'pending',
        status: 'pending',
        customerNote,
      }], { session });

      cart.items = [];
      cart.coupon = undefined;
      await cart.save({ session });

      return order;
    });
  } finally {
    await session.endSession();
  }

  const checkoutSession = await createStripeCheckoutSession({
    order: createdOrder,
    customerEmail,
    successUrl:
      successUrl ||
      process.env.STRIPE_SUCCESS_URL ||
      'http://localhost:3000/checkout/success?session_id={CHECKOUT_SESSION_ID}',
    cancelUrl:
      cancelUrl ||
      process.env.STRIPE_CANCEL_URL ||
      'http://localhost:3000/checkout/cancel',
  });

  createdOrder.stripeSessionId = checkoutSession.id;
  await createdOrder.save();

  return {
    order: createdOrder,
    checkoutSessionId: checkoutSession.id,
    checkoutUrl: checkoutSession.url,
  };
}
