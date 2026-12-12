export const escapeHtml = (value) => String(value ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#039;');

const formatMoney = (value) => {
  const amount = Number(value);
  return Number.isFinite(amount) ? amount.toFixed(2) : '0.00';
};

const renderItems = (items = []) => `
  <table role="presentation" width="100%" cellpadding="8" cellspacing="0" style="border-collapse:collapse">
    <thead>
      <tr>
        <th align="left">Item</th>
        <th align="right">Quantity</th>
        <th align="right">Unit price</th>
        <th align="right">Line total</th>
      </tr>
    </thead>
    <tbody>
      ${items.map((item) => `
        <tr>
          <td>${escapeHtml(item.title)}</td>
          <td align="right">${escapeHtml(item.quantity)}</td>
          <td align="right">${formatMoney(item.price)}</td>
          <td align="right">${formatMoney(item.lineTotal ?? item.price * item.quantity)}</td>
        </tr>
      `).join('')}
    </tbody>
  </table>`;

const renderTotals = (order) => `
  <table role="presentation" width="100%" cellpadding="4" cellspacing="0">
    <tr><td align="right">Subtotal: ${formatMoney(order.subtotal)}</td></tr>
    <tr><td align="right">Shipping fee: ${formatMoney(order.shippingFee)}</td></tr>
    <tr><td align="right">Tax: ${formatMoney(order.tax)}</td></tr>
    <tr><td align="right">Discounts: ${formatMoney(order.discounts)}</td></tr>
    <tr><td align="right"><strong>Total: ${formatMoney(order.totalPrice)}</strong></td></tr>
  </table>`;

const renderAddress = (address = {}) => `
  <p>
    ${escapeHtml(address.fullName)}<br>
    ${escapeHtml(address.street)}<br>
    ${escapeHtml(address.city)}${address.postalCode ? `, ${escapeHtml(address.postalCode)}` : ''}<br>
    ${escapeHtml(address.country || 'Palestine')}<br>
    ${escapeHtml(address.phone)}
  </p>`;

const EVENT_DETAILS = {
  cash_created: {
    subject: 'Koda Store - Order received',
    heading: 'Your order has been received',
    message: 'Thank you for your order. It is currently pending administrator confirmation.',
  },
  confirmed: {
    subject: 'Koda Store - Order confirmed',
    heading: 'Your order is confirmed',
    message: 'The store has confirmed your order and will prepare it for delivery.',
  },
  shipped: {
    subject: 'Koda Store - Order shipped',
    heading: 'Your order has shipped',
    message: 'Your order is on its way.',
  },
  delivered: {
    subject: 'Koda Store - Order delivered',
    heading: 'Your order was delivered',
    message: 'Your order has been marked as delivered.',
  },
  cancelled: {
    subject: 'Koda Store - Order cancelled',
    heading: 'Your order was cancelled',
    message: 'Your order has been cancelled and stock, where applicable, has been restored.',
  },
  returned: {
    subject: 'Koda Store - Order returned',
    heading: 'Your order was returned',
    message: 'Your order has been marked as returned.',
  },
};

export const renderOrderEmail = (order, eventType) => {
  const details = EVENT_DETAILS[eventType];
  if (!order || !details) return null;

  return {
    subject: `${details.subject} #${escapeHtml(order._id)}`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:680px;margin:auto">
        <h1>${escapeHtml(details.heading)}</h1>
        <p>${escapeHtml(details.message)}</p>
        <p><strong>Order:</strong> #${escapeHtml(order._id)}</p>
        ${renderItems(order.items)}
        ${renderTotals(order)}
        <h2>Shipping address</h2>
        ${renderAddress(order.shippingAddress)}
      </div>
    `,
  };
};
