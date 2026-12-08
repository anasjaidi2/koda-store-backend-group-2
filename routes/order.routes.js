import express from 'express';
import { checkoutCashOrder } from '../controllers/order.controller.js';
import { auth } from '../middleware/auth.middleware.js';

const router = express.Router();

router.post('/checkout/cash', auth, checkoutCashOrder);

export default router;