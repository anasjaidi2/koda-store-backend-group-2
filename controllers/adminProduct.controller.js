import Product from '../models/Product.js';
import { getFinalPrice } from '../utils/pricing.js';
import { createProductSchema, idParamSchema } from '../validation/product.validator.js';
import {
  uploadProductImages,
  deleteProductImagesFromCloudinary
} from '../utils/cloudinaryMedia.js';

// تحويل الرموز الخاصة في الـ regex لنص عادي (حماية من regex injection)
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const ADMIN_SORTS = {
  newest: { createdAt: -1, _id: -1 },
  oldest: { createdAt: 1, _id: 1 },
  price_asc: { price: 1, _id: 1 },
  price_desc: { price: -1, _id: -1 },
  name_asc: { name: 1, _id: 1 },
  stock_asc: { stock: 1, _id: 1 },
};

// تحديد حالة المخزون في جدول الداشبورد
const stockStatus = (stock) => (stock > 0 ? 'in_stock' : 'out_of_stock');

// تشكيل صف مختصر للمنتج داخل قائمة الأدمن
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

// تحليل removeImageIds سواء جاءت كمصفوفة أو JSON string من multipart/form-data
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

// تحليل حقول JSON عند إرسال الطلب بصيغة multipart/form-data
const normalizeProductPayload = async (body, files) => {
  const payload = { ...body };

  if (typeof payload.tags === 'string' && payload.tags.trim().startsWith('[')) {
    try {
      payload.tags = JSON.parse(payload.tags);
    } catch {
      // يترك للتحقق عبر Joi لإرجاع خطأ واضح
    }
  }

  if (typeof payload.images === 'string' && payload.images.trim().startsWith('[')) {
    try {
      payload.images = JSON.parse(payload.images);
    } catch {
      // يترك للتحقق عبر Joi لإرجاع خطأ واضح
    }
  }

  const uploadedImages = await uploadProductImages(files);
  if (uploadedImages.length > 0) {
    const existingImages = Array.isArray(payload.images) ? payload.images : [];
    payload.images = [...existingImages, ...uploadedImages];
  }

  return payload;
};

// عرض قائمة المنتجات للأدمن مع الفلاتر والعدادات والـ pagination
export const adminListProducts = async (req, res, next) => {
  try {
    const { q, category, subcategory, isActive, featured, stockStatus: ss, sort, page, limit } =
      req.valid.query;

    // الفلاتر الأساسية المشتركة بين القائمة والعدادات
    const base = {};
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      base.$or = [{ name: rx }, { sku: rx }, { brand: rx }];
    }
    if (category) base.category = category;
    if (subcategory) base.subcategory = subcategory;
    if (isActive !== undefined) base.isActive = isActive;

    // فلاتر إضافية خاصة بالنتائج والـ total فقط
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

// عرض تفاصيل منتج واحد للأدمن بما فيه بيانات المنشئ والمنتجات غير النشطة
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

// إنشاء منتج جديد وربطه بالأدمن الحالي مع دعم رفع الصور على Cloudinary
export const adminCreateProduct = async (req, res, next) => {
  try {
    const normalizedBody = await normalizeProductPayload(req.body, req.files);
    const { error, value } = createProductSchema.validate(normalizedBody, {
      abortEarly: false
    });
    if (error) {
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
    return next(err);
  }
};

// تعديل بيانات منتج موجود مع إضافة صور جديدة أو حذف صور محددة من Cloudinary
export const adminUpdateProduct = async (req, res, next) => {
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
    const uploadedImages = await uploadProductImages(req.files);

    const normalizedBody = { ...restBody };
    if (typeof normalizedBody.tags === 'string' && normalizedBody.tags.trim().startsWith('[')) {
      try {
        normalizedBody.tags = JSON.parse(normalizedBody.tags);
      } catch {
        // يترك للتحقق عبر Joi
      }
    }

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

    const { error, value } = createProductSchema
      .fork(Object.keys(createProductSchema.describe().keys), (schema) => schema.optional())
      .validate(normalizedBody, { abortEarly: false });

    if (error) {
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

    await deleteProductImagesFromCloudinary(orphanedImages);

    return res.status(200).json({ data: { product } });
  } catch (err) {
    return next(err);
  }
};

// حذف منتج من قاعدة البيانات وحذف صوره من Cloudinary مع الإبقاء على snapshots الطلبات القديمة
export const adminDeleteProduct = async (req, res, next) => {
  try {
    const { error: paramError } = idParamSchema.validate(req.params);
    if (paramError) {
      return res.status(400).json({ error: { code: 'INVALID_ID', message: 'Invalid product ID' } });
    }

    const product = await Product.findByIdAndDelete(req.params.id);
    if (!product) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Product not found' } });
    }

    await deleteProductImagesFromCloudinary(product.images);
    return res.status(200).json({ data: { deleted: true, id: product._id } });
  } catch (err) {
    return next(err);
  }
};