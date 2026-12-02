import { Router } from 'express';
import { protect } from '../middleware/auth.middleware.js';
import { adminOnly } from '../middleware/admin.middleware.js';
import { uploadProductImagesMiddleware } from '../middleware/uploadProductImages.js';
import {
  adminCreateProduct,
  adminUpdateProduct,
  adminDeleteProduct
} from '../controllers/adminProduct.controller.js';

const router = Router();

router.use(protect, adminOnly);
router.post('/products', uploadProductImagesMiddleware, adminCreateProduct);
router.patch('/products/:id', uploadProductImagesMiddleware, adminUpdateProduct);
router.delete('/products/:id', adminDeleteProduct);

export default router;