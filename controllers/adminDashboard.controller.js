import Order from '../models/Order.model.js';
import User from '../models/User.model.js';

const timezone = 'Asia/Gaza';
const localDate = new Intl.DateTimeFormat('sv-SE', {
  timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit',
});
const dateKey = (date, format = '%Y-%m-%d') => ({ $dateToString: { date, format, timezone } });
const roundMoney = (amount) => Number(amount.toFixed(2));

export const getAdminDashboard = async (_req, res) => {
  // Represent Gaza calendar days as UTC labels so day/month arithmetic remains DST-safe.
  const [year, month, day] = localDate.format(new Date()).split('-').map(Number);
  const days = Array.from({ length: 7 }, (_, i) =>
    new Date(Date.UTC(year, month - 1, day - 6 + i)).toISOString().slice(0, 10));
  const monthKey = (offset) => new Date(Date.UTC(year, month - 1 + offset, 1)).toISOString().slice(0, 7);
  const currentMonth = monthKey(0);
  const previousMonth = monthKey(-1);
  const paid = { paymentStatus: 'paid', status: { $nin: ['cancelled', 'returned'] } };
  const paidOn = { $ifNull: ['$paidAt', '$createdAt'] };
  const cashTotal = { $sum: '$totalPrice' };

  const [[stats], totalCustomers] = await Promise.all([
    Order.aggregate([{
      $facet: {
        revenue: [
          { $match: paid },
          { $group: {
            _id: null,
            total: cashTotal,
            current: { $sum: { $cond: [{ $eq: [dateKey(paidOn, '%Y-%m'), currentMonth] }, '$totalPrice', 0] } },
            previous: { $sum: { $cond: [{ $eq: [dateKey(paidOn, '%Y-%m'), previousMonth] }, '$totalPrice', 0] } },
          } },
        ],
        orderCounts: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
        topProducts: [
          { $match: paid },
          { $sort: { createdAt: -1, _id: -1 } },
          { $unwind: '$items' },
          { $group: {
            _id: '$items.product', title: { $first: '$items.title' },
            units: { $sum: '$items.quantity' }, revenue: { $sum: '$items.lineTotal' },
          } },
          { $sort: { units: -1, revenue: -1, _id: 1 } },
          { $limit: 5 },
        ],
        dailyOrders: [
          { $group: { _id: dateKey('$createdAt'), count: { $sum: 1 } } },
          { $match: { _id: { $in: days } } },
        ],
        dailyRevenue: [
          { $match: paid },
          { $group: { _id: dateKey(paidOn), revenue: cashTotal } },
          { $match: { _id: { $in: days } } },
        ],
        recentOrders: [
          { $sort: { createdAt: -1, _id: -1 } },
          { $limit: 5 },
          { $project: {
            customerName: '$shippingAddress.fullName', status: 1, paymentStatus: 1, totalPrice: 1, createdAt: 1,
          } },
        ],
      },
    }]),
    User.countDocuments({ role: 'customer' }),
  ]);

  const { total = 0, current = 0, previous = 0 } = stats.revenue[0] || {};
  const statuses = Order.schema.path('status').enumValues;
  const orderCounts = Object.fromEntries(statuses.map((status) => [status, 0]));
  for (const { _id, count } of stats.orderCounts) orderCounts[_id] = count;

  const countsByDay = new Map(stats.dailyOrders.map(({ _id, count }) => [_id, count]));
  const revenueByDay = new Map(stats.dailyRevenue.map(({ _id, revenue }) => [_id, revenue]));

  res.json({ data: {
    currency: 'EGP',
    revenue: {
      total: roundMoney(total),
      currentMonth: roundMoney(current),
      previousMonth: roundMoney(previous),
      growthPercent: previous > 0 ? roundMoney((current - previous) / previous * 100) : null,
    },
    orderCounts,
    topProducts: stats.topProducts.map(({ _id, title, units, revenue }) =>
      ({ productId: _id, title, units, revenue: roundMoney(revenue) })),
    daily: days.map((date) => ({
      date, orderCount: countsByDay.get(date) ?? 0, revenue: roundMoney(revenueByDay.get(date) ?? 0),
    })),
    recentOrders: stats.recentOrders,
    totalCustomers,
  } });
};
