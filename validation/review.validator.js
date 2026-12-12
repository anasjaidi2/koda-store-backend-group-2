import Joi from 'joi';

const objectId = Joi.string().hex().length(24);

// POST body: النجوم رقم صحيح من 1 إلى 5، والتعليق اختياري
export const reviewBodySchema = Joi.object({
  rating: Joi.number().integer().min(1).max(5).required(),
  comment: Joi.string().trim().max(1000).allow(''),
});

export const reviewListQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(50).default(10),
});

export const productReviewsParamSchema = Joi.object({ productId: objectId.required() });
export const reviewParamSchema = Joi.object({ productId: objectId.required(), reviewId: objectId.required() });