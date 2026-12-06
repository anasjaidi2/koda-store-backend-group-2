import Product from '../models/Product.js';
import { getFinalPrice } from '../utils/pricing.js';
import { createProductSchema, idParamSchema } from '../validation/product.validator.js';
import {
  uploadProductImages,
  deleteProductImagesFromCloudinary
} from '../utils/cloudinaryMedia.js';

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const ADMIN_SORTS = {
  newest: { createdAt: -1, _id: -1 },
  oldest: { createdAt: 1, _id: 1 },
  price_asc: { price: 1, _id: 1 },
  price_desc: { price: -1, _id: 1 },
  name_asc: { name: 1, _id: 1 },
  stock_asc: { stock: 1, _id: 1 },
};

const stockStatus = (stock) => (stock > 0 ? 'in_stock' : 'out_of_stock');

const toAdminRow = (p) => ({
  id: p._id,
  name: p.name,
  slug: p.slug,
  sku: p.sku,
  image: p.images?.[0]?.url,
  brand: p.brand,
  category: p.category && { id: p.category._id, name: p.category.name },
  subcategory: p.subcategory && { id: p.subcategory._id, name: p.subcategory.name },
  price: p.price,
  discountPrice: p.discountPrice ?? null,
  finalPrice: getFinalPrice(p),
  stock: p.stock,
  stockStatus: stockStatus(p.stock),
  featured: p.featured,
  isActive: p.isActive,
  createdAt: p.createdAt,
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
const buildUpdateProductSchema = () => {
  const keys = Object.keys(createProductSchema.describe().keys);
  return createProductSchema
    .fork(keys, (schema) => schema.optional())
    .prefs({ noDefaults: true });
};

const cleanupUploadedImages = async (uploadedImages) => {
  if (!Array.isArray(uploadedImages) || uploadedImages.length === 0) return;
  await deleteProductImagesFromCloudinary(uploadedImages).catch(() => {});
};

export const adminListProducts = async (req, res, next) => {
  try {
    const { q, category, subcategory, isActive, featured, stockStatus: ss, sort, page, limit } =
      req.valid.query;

    const base = {};
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      base.$or = [{ name: rx }, { sku: rx }, { brand: rx }];
    }
    if (category) base.category = category;
    if (subcategory) base.subcategory = subcategory;
    if (isActive !== undefined) base.isActive = isActive;

    const listFilter = { ...base };
    if (featured !== undefined) listFilter.featured = featured;
    if (ss === 'in_stock') listFilter.stock = { $gt: 0 };
    if (ss === 'out_of_stock') listFilter.stock = { $lte: 0 };

    const [items, total, featuredCount, inStockCount, outOfStockCount] = await Promise.all([
      Product.find(listFilter)
        .select('-reviews')
        .populate('category subcategory', 'name slug')
        .sort(ADMIN_SORTS[sort])
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Product.countDocuments(listFilter),
      Product.countDocuments({ ...base, featured: true }),
      Product.countDocuments({ ...base, stock: { $gt: 0 } }),
      Product.countDocuments({ ...base, stock: { $lte: 0 } }),
    ]);

    res.json({
      data: items.map(toAdminRow),
      meta: { total, page, limit, totalPages: Math.ceil(total / limit), hasNext: page * limit < total },
      counts: { featured: featuredCount, inStock: inStockCount, outOfStock: outOfStockCount },
    });
  } catch (err) {
    next(err);
  }
};

export const adminGetProduct = async (req, res, next) => {
  try {
    const p = await Product.findById(req.valid.params.id)
      .select('-reviews')
      .populate('category subcategory', 'name slug')
      .populate('createdBy', 'name email')
      .lean();

    if (!p) return res.status(404).json({ status: 'fail', message: 'Product not found' });

    res.json({
      data: {
        ...toAdminRow(p),
        shortDescription: p.shortDescription,
        description: p.description,
        images: p.images,
        tags: p.tags,
        metadata: p.metadata,
        rating: { average: p.averageRating, count: p.numReviews },
        createdBy: p.createdBy,
        updatedAt: p.updatedAt,
      },
    });
  } catch (err) {
    next(err);
  }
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
    const imagesToDelete = previousImages.filter((img) => removeIdSet.has(img.public_id));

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

    const { error, value } = buildUpdateProductSchema().validate(normalizedBody, {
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

    Object.assign(product, value);
    await product.save();

    const finalImageIds = new Set((product.images || []).map((img) => img.public_id));
    const orphanedImages = [
      ...imagesToDelete,
      ...previousImages.filter(
        (img) => !finalImageIds.has(img.public_id) && !imagesToDelete.some((d) => d.public_id === img.public_id)
      )
    ];

    if (orphanedImages.length > 0) {
      await deleteProductImagesFromCloudinary(orphanedImages);
    }

    return res.status(200).json({ data: { product } });
  } catch (err) {
    await cleanupUploadedImages(uploadedImages);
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
    return next(err);
  }
};