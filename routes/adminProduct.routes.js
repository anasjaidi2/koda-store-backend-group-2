import { Router } from 'express';
import { protect } from '../middleware/auth.middleware.js';
import { uploadProductImagesMiddleware } from '../middleware/uploadProductImages.js';
import {
  adminCreateProduct,
  adminUpdateProduct,
  adminDeleteProduct
} from '../controllers/adminProduct.controller.js';

const router = Router();


const requireAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({
      error: {
        code: 'FORBIDDEN',
        message: 'Admin access required'
      }
    });
  }
  return next();
};

router.use(protect, requireAdmin);
router.post('/products', uploadProductImagesMiddleware, adminCreateProduct);
router.patch('/products/:id', uploadProductImagesMiddleware, adminUpdateProduct);
router.delete('/products/:id', adminDeleteProduct);

export default router;