import { Router } from 'express';
import { auth, adminOnly } from '../middleware/auth.middleware.js';
import { uploadProductImagesMiddleware } from '../middleware/uploadProductImages.js';
import {
  adminCreateProduct,
  adminUpdateProduct,
  adminDeleteProduct
} from '../controllers/adminProduct.controller.js';

const router = Router();

// حماية جميع مسارات إدارة المنتجات للأدمن فقط
router.use(auth, adminOnly);

// مسارات إنشاء وتعديل وحذف المنتجات مع دعم رفع الصور عبر Multer
router.post('/products', uploadProductImagesMiddleware, adminCreateProduct);
router.patch('/products/:id', uploadProductImagesMiddleware, adminUpdateProduct);
router.delete('/products/:id', adminDeleteProduct);

export default router;