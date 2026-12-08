import mongoose from 'mongoose';
import Cart from '../models/Cart.model.js';
import Product from '../models/Product.js';
import Order from '../models/Order.model.js';
import { calculatePricing } from '../utils/pricing.js';

export async function createCashOrderFromCart({
  userId,
  shippingAddress,
  customerNote = '',
  adminNote = '',
}) {
  const session = await mongoose.startSession();

  try {
    let createdOrder = null;

    await session.withTransaction(async () => {
      const cart = await Cart.findOne({ user: userId }).session(session);
      if (!cart || !Array.isArray(cart.items) || cart.items.length === 0) {
        const err = new Error('Cart is empty');
        err.status = 400;
        err.code = 'EMPTY_CART';
        throw err;
      }

      const orderItems = [];
      const pricingItems = [];

      for (const item of cart.items) {
        if (!Number.isInteger(item.quantity) || item.quantity < 1) {
          const err = new Error('Invalid item quantity in cart');
          err.status = 400;
          err.code = 'INVALID_QUANTITY';
          throw err;
        }

        const updatedProduct = await Product.findOneAndUpdate(
          {
            _id: item.product,
            isActive: true,
            stock: { $gte: item.quantity },
          },
          {
            $inc: { stock: -item.quantity },
          },
          {
            new: true,
            session,
          }
        );

        if (!updatedProduct) {
          const err = new Error(
            `Insufficient stock or unavailable product for ${item.name || item.product}`
          );
          err.status = 409;
          err.code = 'INSUFFICIENT_STOCK';
          throw err;
        }

        const unitPrice = Number(updatedProduct.price ?? item.price ?? 0);
        const lineTotal = Number((unitPrice * item.quantity).toFixed(2));
        const imageUrl =
          item.image ||
          (Array.isArray(updatedProduct.images) && updatedProduct.images[0]?.url) ||
          '';

        orderItems.push({
          product: updatedProduct._id,
          title: updatedProduct.name || item.name,
          image: imageUrl,
          price: unitPrice,
          quantity: item.quantity,
          lineTotal,
        });

        pricingItems.push({
          price: unitPrice,
          quantity: item.quantity,
        });
      }

      const pricing = calculatePricing(pricingItems, cart.coupon);
      const subtotal = Number(pricing.subtotal ?? 0);
      const shippingFee = Number(pricing.shippingFee ?? 0);
      const tax = Number(pricing.tax ?? 0);
      const discounts = Number(pricing.discountAmount ?? 0);
      const totalPrice =
        pricing.total !== undefined && pricing.total !== null
          ? Number(pricing.total)
          : Math.max(0, Number((subtotal + shippingFee + tax - discounts).toFixed(2)));

      const [orderDoc] = await Order.create(
        [
          {
            user: userId,
            items: orderItems,
            shippingAddress,
            subtotal,
            shippingFee,
            tax,
            discounts,
            totalPrice,
            paymentMethod: 'cash',
            paymentStatus: 'pending',
            status: 'pending',
            customerNote,
            adminNote,
          },
        ],
        { session }
      );

      cart.items = [];
      cart.coupon = undefined;
      await cart.save({ session });

      createdOrder = orderDoc;
    });

    return createdOrder;
  } finally {
    await session.endSession();
  }
}