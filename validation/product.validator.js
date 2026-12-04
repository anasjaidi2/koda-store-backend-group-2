import Joi from 'joi';

// شكل _id بتاع MongoDB: نص hex طوله 24 حرف
const objectId = Joi.string().hex().length(24);

// GET /products : الأسماء حسب العقد. باقي الـ params بتتتجاهل.
export const listQuerySchema = Joi.object({
  search: Joi.string().trim().max(100),
  category: Joi.string().trim().lowercase(),      // slug
  subcategory: Joi.string().trim().lowercase(),   // slug
  brand: Joi.string().trim().max(80),
  tags: Joi.string().trim().max(200),             // مفصولة بفاصلة: tags=organic,fresh
  minPrice: Joi.number().min(0),
  maxPrice: Joi.number().min(0).when('minPrice', {
    is: Joi.exist(),
    then: Joi.number().min(Joi.ref('minPrice')),  // minPrice <= maxPrice
  }),
  featured: Joi.boolean(),
  sort: Joi.string().valid('default', 'newest', 'price', '-price', 'rating').default('default'),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(12),
});

export const productIdParamSchema = Joi.object({ productId: objectId.required() });

export const relatedQuerySchema = Joi.object({
  limit: Joi.number().integer().min(1).max(20).default(8),
});

// ---------- #14: إنشاء منتج ----------
export const createProductSchema = Joi.object({
  name: Joi.string().trim().min(2).max(200).required(),
  shortDescription: Joi.string().trim().max(500).required(),
  description: Joi.string().trim().max(5000).required(),
  sku: Joi.string().trim().uppercase().max(50),                        // اختياري
  price: Joi.number().min(0).required(),                             
  discountPrice: Joi.number().min(0).max(Joi.ref('price')),        
  stock: Joi.number().integer().min(0).default(0),
  // لازم صورة واحدة على الأقل، وكل صورة { public_id, url }
  images: Joi.array().min(1).max(10).required().items(Joi.object({
    public_id: Joi.string().required(),
    url: Joi.string().uri().required(),
  })),
  category: objectId.required(),
  subcategory: objectId.allow(null),
  brand: Joi.string().trim().max(80),
  tags: Joi.array().max(20).items(Joi.string().trim().max(30)),
  featured: Joi.boolean(),
  isActive: Joi.boolean(),
  metadata: Joi.object({
    title: Joi.string().max(120),
    description: Joi.string().max(300),
    keywords: Joi.array().items(Joi.string()),
  }),
});

// ---------- #19: الـ admin ----------
export const idParamSchema = Joi.object({
  id: Joi.string().hex().length(24).required(),
});

// الفرق عن الـ public: القسم بالـ id (من dropdown في الداشبورد)،
// وفي فلتر isActive و stockStatus، وlimit أكبر.
export const adminListQuerySchema = Joi.object({
  q: Joi.string().trim().max(100),
  category: Joi.string().hex().length(24),
  subcategory: Joi.string().hex().length(24),
  isActive: Joi.boolean(),
  featured: Joi.boolean(),
  stockStatus: Joi.string().valid('in_stock', 'out_of_stock'),
  sort: Joi.string()
    .valid('newest', 'oldest', 'price_asc', 'price_desc', 'name_asc', 'stock_asc')
    .default('newest'),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
});