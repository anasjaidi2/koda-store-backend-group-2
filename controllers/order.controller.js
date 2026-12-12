import { createCashOrderFromCart, createStripeOrderFromCart } from '../services/order.checkout.service.js';
import { constructStripeEvent } from '../services/stripe.service.js';
import { handleStripeWebhookEvent } from '../services/stripe.webhook.service.js';
import { sendOrderEmail } from '../services/orderEmail.service.js';

export async function checkoutCashOrder(req, res, next) {
  try {
    const { shippingAddress, customerNote } = req.valid.body;
    const order = await createCashOrderFromCart({
      userId: req.user._id,
      shippingAddress,
      customerNote,
    });

    await sendOrderEmail(order._id, 'cash_created');

    const data = order.toObject();
    delete data.adminNote;
    return res.status(201).json({
      success: true,
      message: 'Cash order created successfully',
      data,
    });
  } catch (error) {
    return next(error);
  }
}

export async function checkoutStripeOrder(req, res, next) {
  try {
    const { shippingAddress, customerNote, successUrl, cancelUrl } = req.valid.body;
    const result = await createStripeOrderFromCart({
      userId: req.user._id,
      customerEmail: req.user?.email,
      shippingAddress,
      customerNote,
      successUrl,
      cancelUrl,
    });

    const orderData = result.order.toObject();
    delete orderData.adminNote;

    return res.status(201).json({
      success: true,
      message: 'Stripe checkout session created successfully',
      data: {
        order: orderData,
        checkoutSessionId: result.checkoutSessionId,
        checkoutUrl: result.checkoutUrl,
      },
    });
  } catch (error) {
    return next(error);
  }
}

export async function stripeWebhook(req, res) {
  const signature = req.headers['stripe-signature'];
  if (!signature) {
    return res.status(400).json({ error: { code: 'MISSING_SIGNATURE', message: 'Missing Stripe signature' } });
  }

  let event;
  try {
    event = constructStripeEvent(req.body, signature);
  } catch (error) {
    return res.status(400).json({
      error: {
        code: 'INVALID_WEBHOOK_SIGNATURE',
        message: error?.message || 'Invalid Stripe webhook signature',
      },
    });
  }

  try {
    const result = await handleStripeWebhookEvent(event);
    return res.status(200).json({ received: true, ...result });
  } catch (error) {
    return res.status(500).json({
      error: {
        code: 'WEBHOOK_PROCESSING_FAILED',
        message: error?.message || 'Failed to process Stripe webhook event',
      },
    });
  }
}
