import { Router } from 'express';
import { auth, adminOnly } from '../middleware/auth.middleware.js';
import {
  adminCreateProduct,
  adminUpdateProduct,
  adminDeleteProduct
} from '../controllers/adminProduct.controller.js';

const router = Router();

// حماية جميع مسارات إدارة المنتجات للأدمن فقط
router.use(auth, adminOnly);

router.post('/', adminCreateProduct);
router.patch('/:id', adminUpdateProduct);
router.delete('/:id', adminDeleteProduct);

export default router;