import { v2 as cloudinary } from 'cloudinary';
import Product from '../models/Product.js';
import { getFinalPrice } from '../utils/pricing.js';
import { createProductSchema, idParamSchema } from '../validation/product.validator.js';

// تحويل الرموز الخاصة في الـ regex لنص عادي (حماية من regex injection)
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// ترتيب ثابت مع _id في النهاية عشان الترتيب بين الصفحات ميتلخبطش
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

// التأكد من وجود إعدادات Cloudinary قبل محاولة الحذف منها
const hasCloudinaryConfig = () =>
  Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );

// حذف الصور من Cloudinary بدون تعطيل العملية لو الحذف فشل
const deleteCloudinaryImages = async (images = []) => {
  if (!hasCloudinaryConfig() || !Array.isArray(images) || images.length === 0) return;
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET
  });
  await Promise.allSettled(
    images
      .map((img) => img?.public_id)
      .filter(Boolean)
      .map((publicId) => cloudinary.uploader.destroy(publicId))
  );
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

// إنشاء منتج جديد وربطه بالأدمن الحالي
export const adminCreateProduct = async (req, res, next) => {
  try {
    const { error, value } = createProductSchema.validate(req.body, {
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

// تعديل بيانات منتج موجود وحذف أي صور مستبعدة من Cloudinary
export const adminUpdateProduct = async (req, res, next) => {
  try {
    const { error: paramError } = idParamSchema.validate(req.params);
    if (paramError) {
      return res.status(400).json({ error: { code: 'INVALID_ID', message: 'Invalid product ID' } });
    }

    const { error, value } = createProductSchema
      .fork(Object.keys(createProductSchema.describe().keys), (schema) => schema.optional())
      .validate(req.body, { abortEarly: false });

    if (error) {
      return res.status(422).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid update data',
          fields: error.details.map((d) => ({ field: d.path.join('.'), message: d.message }))
        }
      });
    }

    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Product not found' } });
    }

    const previousImages = Array.isArray(product.images) ? [...product.images] : [];
    Object.assign(product, value);
    await product.save();

    if (Array.isArray(value.images)) {
      const nextIds = new Set(value.images.map((i) => i.public_id));
      const removedImages = previousImages.filter((i) => !nextIds.has(i.public_id));
      await deleteCloudinaryImages(removedImages);
    }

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

    await deleteCloudinaryImages(product.images);
    return res.status(200).json({ data: { deleted: true, id: product._id } });
  } catch (err) {
    return next(err);
  }
};