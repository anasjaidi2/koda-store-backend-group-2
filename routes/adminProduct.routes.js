import { Router } from 'express';
import { auth, adminOnly } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { adminListQuerySchema, productIdParamSchema } from '../validation/product.validator.js';
import { adminListProducts, adminGetProduct } from '../controllers/adminProduct.controller.js';

const router = Router();   // متسجّل في app.js على /api/v1/admin/products

// كل اللي تحت admin بس: 401 لو مفيش توكن صالح، 403 لو مش admin
router.use(auth, adminOnly);

router.get('/', validate(adminListQuerySchema, 'query'), adminListProducts);
router.get('/:productId', validate(productIdParamSchema, 'params'), adminGetProduct);

export default router;