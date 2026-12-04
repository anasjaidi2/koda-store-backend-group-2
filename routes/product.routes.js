import { Router } from 'express';
import { validate } from '../middleware/validate.middleware.js';
import { listQuerySchema, productIdParamSchema, relatedQuerySchema } from '../validation/product.validator.js';
import { listProducts, getProduct, getRelated } from '../controllers/product.controller.js';

const router = Router();  

router.get('/', validate(listQuerySchema, 'query'), listProducts);
router.get('/:productId/related', validate(productIdParamSchema, 'params'), validate(relatedQuerySchema, 'query'), getRelated);
router.get('/:productId', validate(productIdParamSchema, 'params'), getProduct);

export default router;