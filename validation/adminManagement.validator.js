import Joi from 'joi';

const id = Joi.string().hex().length(24);
const role = Joi.string().valid('customer', 'admin');
const pageFields = {
  search: Joi.string().trim().min(1).max(120),
  page: Joi.number().integer().min(1).max(100000).default(1),
  limit: Joi.number().integer().min(1).max(100).default(15),
};
const userFields = {
  username: Joi.string().trim().min(1).max(120),
  email: Joi.string().trim().lowercase().email({ tlds: { allow: false } }).max(254),
  password: Joi.string().min(8).max(72).custom((value, helpers) =>
    Buffer.byteLength(value, 'utf8') <= 72 ? value : helpers.error('string.max', { limit: 72 })),
  phone: Joi.string().trim().max(40).allow(''),
  avatar: Joi.string().trim().uri({ scheme: ['http', 'https'] }).max(2048).allow(''),
  role,
};

export const adminIdParams = Joi.object({ id: id.required() });
export const adminUserListQuery = Joi.object({ ...pageFields, role });
export const adminUserCreateBody = Joi.object(userFields).fork(
  ['username', 'email', 'password'],
  (field) => field.required(),
);
export const adminUserUpdateBody = Joi.object(userFields).or(...Object.keys(userFields));
export const adminOrderListQuery = Joi.object({
  ...pageFields,
  status: Joi.string().valid('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'returned'),
  paymentMethod: Joi.string().valid('cash', 'stripe'),
  paymentStatus: Joi.string().valid('pending', 'paid', 'failed', 'refunded'),
  from: Joi.date().iso(),
  to: Joi.date().iso().when('from', { is: Joi.exist(), then: Joi.date().min(Joi.ref('from')) }),
  sort: Joi.string().valid('newest', 'oldest', 'totalAsc', 'totalDesc').default('newest'),
});

export const adminOrderUpdateBody = Joi.object({
  status: Joi.string().valid('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'returned'),
  adminNote: Joi.string().trim().max(1000).allow(''),
}).or('status', 'adminNote');

export const adminCartListQuery = Joi.object({
  page: pageFields.page,
  limit: pageFields.limit,
});

export const adminWishlistListQuery = Joi.object({
  page: pageFields.page,
  limit: pageFields.limit,
});