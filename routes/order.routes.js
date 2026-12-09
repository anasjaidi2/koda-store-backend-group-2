import { Router } from 'express';
import Joi from 'joi';
import { checkoutCashOrder } from '../controllers/order.controller.js';
import { auth } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';

const router = Router();
const cashCheckoutBody = Joi.object({
  shippingAddress: Joi.object({
    fullName: Joi.string().trim().max(120).required(),
    phone: Joi.string().trim().max(40).required(),
    city: Joi.string().trim().max(120).required(),
    street: Joi.string().trim().max(240).required(),
    postalCode: Joi.string().trim().max(30).allow(''),
    country: Joi.string().trim().max(120),
  }).required(),
  customerNote: Joi.string().trim().max(1000).allow(''),
});

router.post('/checkout/cash', auth, validate(cashCheckoutBody, 'body'), checkoutCashOrder);

export default router;
