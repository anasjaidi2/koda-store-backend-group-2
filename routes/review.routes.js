import { Router } from 'express';
import { auth } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  reviewBodySchema, reviewListQuerySchema, productReviewsParamSchema, reviewParamSchema,
} from '../validation/review.validator.js';
import { listReviews, addReview, deleteReview } from '../controllers/review.controller.js';

const router = Router();

router.get('/:productId/reviews',
  validate(productReviewsParamSchema, 'params'), validate(reviewListQuerySchema, 'query'), listReviews);

// auth الأول: الضيف ياخد 401 قبل أي validation
router.post('/:productId/reviews',
  auth, validate(productReviewsParamSchema, 'params'), validate(reviewBodySchema, 'body'), addReview);

router.delete('/:productId/reviews/:reviewId',
  auth, validate(reviewParamSchema, 'params'), deleteReview);

export default router;