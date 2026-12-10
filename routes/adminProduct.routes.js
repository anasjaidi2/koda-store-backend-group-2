import { Router } from 'express';
import { auth, adminOnly } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { adminListQuerySchema, productIdParamSchema } from '../validation/product.validator.js';
import { uploadProductImagesMiddleware } from '../middleware/uploadProductImages.js';
import { adminListProducts, adminGetProduct, adminCreateProduct, adminUpdateProduct, adminDeleteProduct } from '../controllers/adminProduct.controller.js';

const router = Router();   // متسجّل في app.js على /api/v1/admin/products

// كل اللي تحت admin بس: 401 لو مفيش توكن صالح، 403 لو مش admin
router.use(auth, adminOnly);

router.get('/', validate(adminListQuerySchema, 'query'), adminListProducts);
router.get('/:productId', validate(productIdParamSchema, 'params'), adminGetProduct);

router.post('/', uploadProductImagesMiddleware, adminCreateProduct);
router.patch('/:id', uploadProductImagesMiddleware, adminUpdateProduct);
router.delete('/:id', adminDeleteProduct);

export default router;