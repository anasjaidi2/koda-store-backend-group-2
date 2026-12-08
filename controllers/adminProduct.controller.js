import { createProductSchema, idParamSchema } from '../validation/product.validator.js';
import { uploadProductImages, deleteProductImagesFromCloudinary } from '../utils/cloudinaryMedia.js';
import Product from '../models/Product.js';
import Category from '../models/Category.js';
import { getFinalPrice } from '../utils/pricing.js';
import { httpError } from '../utils/httpError.js';

const handle = (fn) => (req, res, next) => fn(req, res, next).catch(next);
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');   // حماية من regex injection
const pageMeta = (total, page, limit) =>
  ({ total, page, limit, totalPages: Math.ceil(total / limit), hasNext: page * limit < total });

// category/subcategory ممكن ييجوا كـ id (من dropdown) أو slug. بنرجّع الـ id أو null لو القسم مش موجود.
const resolveCategory = async (v) => {
  if (/^[a-f\d]{24}$/i.test(v)) return v;
  const c = await Category.findOne({ slug: v.toLowerCase() }).select('_id');   // الأدمن يشوف حتى الأقسام غير النشطة
  return c ? c._id : null;
};

const ref = (c) => c && { id: c._id, name: c.name, slug: c.slug };

// AdminProduct: الصف اللي بيظهر في جدول الداشبورد
const toAdminRow = (p) => ({
  id: p._id, name: p.name, slug: p.slug, sku: p.sku,
  image: p.images?.[0]?.url, brand: p.brand,
  category: ref(p.category), subcategory: ref(p.subcategory),
  price: p.price,                      
  discountPrice: p.discountPrice ?? null,  
  finalPrice: getFinalPrice(p),         
  stock: p.stock, stockStatus: p.stock > 0 ? 'in_stock' : 'out_of_stock',
  featured: !!p.featured, isActive: p.isActive,
  createdAt: p.createdAt,
});

// GET /admin/products
// الفرق عن الـ public: بيشوف المنتجات غير النشطة كمان، وفيه counts.
export const adminListProducts = handle(async (req, res) => {
  const { search, category, subcategory, active, featured, stock, page, limit } = req.valid.query;
  const none = () => res.json({
    data: [], meta: pageMeta(0, page, limit), counts: { featured: 0, inStock: 0, outOfStock: 0 },
  });

  // base: بحث + قسم + active. بتتطبق على القائمة وعلى العدّادات.
  const base = {};
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    base.$or = [{ name: rx }, { sku: rx }, { brand: rx }, { tags: rx }];   // الأدمن بيبحث بالـ SKU كمان
  }
  if (category) {
    const id = await resolveCategory(category);
    if (!id) return none();
    base.category = id;
  }
  if (subcategory) {
    const id = await resolveCategory(subcategory);
    if (!id) return none();
    base.subcategory = id;
  }
  if (active !== undefined) base.isActive = active;

  // فلاتر التابات (featured / stock): على القائمة والـ total بس، مش على العدّادات.
  // عشان لما تفلتر "Out of stock" باقي العدّادات ما تبقاش صفر.
  const listFilter = { ...base };
  if (featured !== undefined) listFilter.featured = featured;
  if (stock === 'in') listFilter.stock = { $gt: 0 };
  if (stock === 'out') listFilter.stock = { $lte: 0 };

  const [items, total, featuredCount, inStockCount, outOfStockCount] = await Promise.all([
    Product.find(listFilter).select('-reviews').populate('category subcategory', 'name slug')
      .sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Product.countDocuments(listFilter),                                  // total المفلتر
    Product.countDocuments({ ...base, featured: true }),
    Product.countDocuments({ ...base, stock: { $gt: 0 } }),
    Product.countDocuments({ ...base, stock: { $lte: 0 } }),
  ]);

  res.json({
    data: items.map(toAdminRow),
    meta: pageMeta(total, page, limit),
    counts: { featured: featuredCount, inStock: inStockCount, outOfStock: outOfStockCount },
  });
});

// GET /admin/products/:productId : تفاصيل كاملة، بما فيها غير النشط
export const adminGetProduct = handle(async (req, res) => {
  const p = await Product.findById(req.valid.params.productId)
    .select('-reviews').populate('category subcategory', 'name slug')
    .populate('createdBy', 'username email').lean();
  if (!p) throw httpError(404, 'NOT_FOUND', 'Product not found');

  res.json({
    data: {
      ...toAdminRow(p),
      shortDescription: p.shortDescription, description: p.description,
      images: p.images, tags: p.tags, metadata: p.metadata,
      rating: { average: p.averageRating ?? 0, count: p.numReviews ?? 0 },
      createdBy: p.createdBy, updatedAt: p.updatedAt,
    },
  });
});

const parseRemoveImageIds = (rawIds) => {
  if (!rawIds) return [];
  if (Array.isArray(rawIds)) {
    return rawIds.map((id) => String(id).trim()).filter(Boolean);
  }
  if (typeof rawIds === 'string') {
    const trimmed = rawIds.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        return Array.isArray(parsed)
          ? parsed.map((id) => String(id).trim()).filter(Boolean)
          : [];
      } catch {
        return [];
      }
    }
    return trimmed.split(',').map((id) => id.trim()).filter(Boolean);
  }
  return [];
};

const parseJsonArrayField = (rawValue) => {
  if (typeof rawValue === 'string' && rawValue.trim().startsWith('[')) {
    try {
      return JSON.parse(rawValue);
    } catch {
      return rawValue;
    }
  }
  return rawValue;
};

// مخطط تحديث جزئي لا يفرض قيماً افتراضية على الحقول غير المرسلة
const updateProductSchema = createProductSchema
  .fork(Object.keys(createProductSchema.describe().keys), (schema) => schema.optional())
  .prefs({ noDefaults: true });

const cleanupUploadedImages = async (uploadedImages) => {
  if (!Array.isArray(uploadedImages) || uploadedImages.length === 0) return;
  await deleteProductImagesFromCloudinary(uploadedImages).catch((error) => {
    console.error('Unable to remove uncommitted product images:', error.failedPublicIds || error.message);
  });
};

export const adminCreateProduct = async (req, res, next) => {
  let uploadedImages = [];
  try {
    uploadedImages = await uploadProductImages(req.files);

    const payload = { ...req.body };
    payload.tags = parseJsonArrayField(payload.tags);
    payload.images = parseJsonArrayField(payload.images);

    if (uploadedImages.length > 0) {
      const existingImages = Array.isArray(payload.images) ? payload.images : [];
      payload.images = [...existingImages, ...uploadedImages];
    }

    const { error, value } = createProductSchema.validate(payload, {
      abortEarly: false
    });
    if (error) {
      await cleanupUploadedImages(uploadedImages);
      return res.status(422).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid product data',
          fields: error.details.map((d) => ({ field: d.path.join('.'), message: d.message }))
        }
      });
    }

    const product = await Product.create({
      ...value,
      createdBy: req.user._id
    });

    return res.status(201).json({ data: { product } });
  } catch (err) {
    await cleanupUploadedImages(uploadedImages);
    if (err.name === 'ValidationError') {
      return next(httpError(422, 'VALIDATION_ERROR', 'Invalid product data'));
    }
    return next(err);
  }
};

export const adminUpdateProduct = async (req, res, next) => {
  let uploadedImages = [];
  try {
    const { error: paramError } = idParamSchema.validate(req.params);
    if (paramError) {
      return res.status(400).json({ error: { code: 'INVALID_ID', message: 'Invalid product ID' } });
    }

    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Product not found' } });
    }

    const removeIds = parseRemoveImageIds(req.body.removeImageIds);
    const { removeImageIds: _ignored, ...restBody } = req.body;
    uploadedImages = await uploadProductImages(req.files);

    const normalizedBody = { ...restBody };
    normalizedBody.tags = parseJsonArrayField(normalizedBody.tags);
    normalizedBody.images = parseJsonArrayField(normalizedBody.images);

    const previousImages = Array.isArray(product.images) ? [...product.images] : [];
    const removeIdSet = new Set(removeIds);

    let nextImages = previousImages.filter((img) => !removeIdSet.has(img.public_id));
    if (Array.isArray(normalizedBody.images)) {
      nextImages = normalizedBody.images;
    }
    if (uploadedImages.length > 0) {
      nextImages = [...nextImages, ...uploadedImages];
    }

    if (
      removeIds.length > 0 ||
      uploadedImages.length > 0 ||
      Array.isArray(normalizedBody.images)
    ) {
      normalizedBody.images = nextImages;
    }

    const fieldsToValidate = { ...normalizedBody };
    if (fieldsToValidate.discountPrice !== undefined && fieldsToValidate.price === undefined) {
      fieldsToValidate.price = product.price;
    }
    const { error, value } = updateProductSchema.validate(fieldsToValidate, {
      abortEarly: false
    });

    if (error) {
      await cleanupUploadedImages(uploadedImages);
      return res.status(422).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid update data',
          fields: error.details.map((d) => ({ field: d.path.join('.'), message: d.message }))
        }
      });
    }

    if (normalizedBody.price === undefined) delete value.price;
    if ((value.discountPrice ?? product.discountPrice) > (value.price ?? product.price)) {
      await cleanupUploadedImages(uploadedImages);
      return res.status(422).json({
        error: { code: 'VALIDATION_ERROR', message: 'Discount price cannot exceed price' }
      });
    }

    Object.assign(product, Object.fromEntries(
      Object.entries(value).filter(([, field]) => field !== undefined)
    ));
    await product.save();
    // New uploads now belong to the saved product, even if old media cleanup fails.
    uploadedImages = [];

    const finalImageIds = new Set(product.images.map((img) => img.public_id));
    const orphanedImages = previousImages.filter((img) => !finalImageIds.has(img.public_id));

    try {
      await deleteProductImagesFromCloudinary(orphanedImages);
    } catch (error) {
      const failedPublicIds = error.failedPublicIds || orphanedImages.map((img) => img.public_id);
      console.error('Unable to remove replaced product images:', failedPublicIds);
      return res.status(200).json({
        data: { product },
        warnings: [{ code: 'CLOUDINARY_DELETE_FAILED', failedPublicIds }]
      });
    }

    return res.status(200).json({ data: { product } });
  } catch (err) {
    await cleanupUploadedImages(uploadedImages);
    if (err.name === 'ValidationError') {
      return next(httpError(422, 'VALIDATION_ERROR', 'Invalid product data'));
    }
    return next(err);
  }
};

export const adminDeleteProduct = async (req, res, next) => {
  try {
    const { error: paramError } = idParamSchema.validate(req.params);
    if (paramError) {
      return res.status(400).json({ error: { code: 'INVALID_ID', message: 'Invalid product ID' } });
    }

    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Product not found' } });
    }

    try {
      await deleteProductImagesFromCloudinary(product.images);
    } catch (cloudErr) {
      return res.status(502).json({
        error: {
          code: cloudErr.code || 'CLOUDINARY_DELETE_FAILED',
          message: 'Failed to delete product images; product was kept for retry',
          images: product.images
        }
      });
    }

    await product.deleteOne();
    return res.status(200).json({ data: { deleted: true, id: product._id } });
  } catch (err) {
    if (err.name === 'ValidationError') {
      return next(httpError(422, 'VALIDATION_ERROR', 'Invalid product data'));
    }
    return next(err);
  }
};
