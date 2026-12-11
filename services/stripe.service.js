import Stripe from 'stripe';
import { httpError } from '../utils/httpError.js';

let stripeClient = null;

export function getStripeClient() {
  if (stripeClient) return stripeClient;

  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) {
    throw httpError(500, 'STRIPE_NOT_CONFIGURED', 'Stripe secret key is not configured');
  }

  stripeClient = new Stripe(secretKey);
  return stripeClient;
}

export function constructStripeEvent(rawBody, signature) {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    throw httpError(500, 'STRIPE_WEBHOOK_NOT_CONFIGURED', 'Stripe webhook secret is not configured');
  }

  const stripe = getStripeClient();
  return stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
}

export async function createStripeCheckoutSession({
  order,
  customerEmail,
  successUrl,
  cancelUrl,
}) {
  const stripe = getStripeClient();
  const currency = (process.env.STRIPE_CURRENCY || 'usd').toLowerCase();
  const unitAmount = Math.max(50, Math.round(Number(order.totalPrice) * 100));

  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    payment_method_types: ['card'],
    customer_email: customerEmail || undefined,
    line_items: [
      {
        price_data: {
          currency,
          product_data: {
            name: `Order #`,
            description: `Koda Store order ( item(s))`,
          },
          unit_amount: unitAmount,
        },
        quantity: 1,
      },
    ],
    metadata: {
      orderId: String(order._id),
      userId: String(order.user),
    },
    success_url: successUrl,
    cancel_url: cancelUrl,
  });

  return session;
}
