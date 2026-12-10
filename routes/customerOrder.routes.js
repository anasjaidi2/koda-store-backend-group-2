import { Router } from 'express';
import { auth } from '../middleware/auth.middleware.js';
import {
  getMyOrders,
  getMyOrderById,
  cancelMyOrder
} from '../controllers/customerOrder.controller.js';

const router = Router();

// جميع مسارات طلبات العميل تتطلب تسجيل الدخول
router.use(auth);

// عرض سجل طلبات العميل، تفاصيل طلب محدد، وإلغاء طلب مسموح بإلغائه
router.get('/', getMyOrders);
router.get('/:id', getMyOrderById);
router.patch('/:id/cancel', cancelMyOrder);
router.post('/:id/cancel', cancelMyOrder);

export default router;