import Order from '../models/Order.model.js';
import { sendEmail } from '../utils/sendEmail.js';
import { renderOrderEmail } from '../utils/orderEmailTemplates.js';

const validEvents = new Set([
  'cash_created',
  'confirmed',
  'shipped',
  'delivered',
  'cancelled',
  'returned',
]);

export async function sendOrderEmail(orderId, eventType) {
  if (!validEvents.has(eventType)) return { sent: false, reason: 'INVALID_EVENT' };

  try {
    const order = await Order.findById(orderId).populate('user', 'username email').lean();
    if (!order) return { sent: false, reason: 'ORDER_NOT_FOUND' };

    const email = order.user?.email;
    if (!email) {
      console.error(`Order email skipped for ${orderId}: customer email not found`);
      return { sent: false, reason: 'CUSTOMER_EMAIL_NOT_FOUND' };
    }

    const rendered = renderOrderEmail(order, eventType);
    if (!rendered) return { sent: false, reason: 'INVALID_EVENT' };

    await sendEmail(email, rendered.subject, rendered.html);
    return { sent: true, orderId: String(orderId), eventType };
  } catch (error) {
    console.error(`Order email failed for ${orderId} (${eventType}):`, error.message);
    return { sent: false, reason: 'SMTP_ERROR' };
  }
}
