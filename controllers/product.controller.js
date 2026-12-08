import Product from '../models/Product.js';
import Category from '../models/Category.js';
import { hasDiscount, getFinalPrice, getDiscountPercent } from '../utils/pricing.js';
import { httpError } from '../utils/httpError.js';

// أي خطأ في handler بيروح لـ error.middleware (شغّال على أي نسخة Express)
const handle = (fn) => (req, res, next) => fn(req, res, next).catch(next);

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');   // حماية من regex injection

const pageMeta = (total, page, limit) =>
  ({ total, page, limit, totalPages: Math.ceil(total / limit), hasNext: page * limit < total });

// السعر الفعلي داخل الـ aggregation: نفس قاعدة utils/pricing.js (الخصم لازم > 0 و < price)
const EFFECTIVE_PRICE = {
  $cond: [{ $and: [{ $gt: ['$discountPrice', 0] }, { $lt: ['$discountPrice', '$price'] }] }, '$discountPrice', '$price'],
};

// الترتيب المسموح (allowlist) حسب العقد. _id في الآخر عشان الترتيب ثابت بين الصفحات.
const SORTS = {
  default: { featured: -1, createdAt: -1, _id: -1 },   // المميز الأول ثم الأحدث
  newest:  { createdAt: -1, _id: -1 },
  price:   { finalPrice: 1, _id: 1 },                  // بالسعر الفعلي مش الأصلي
  '-price': { finalPrice: -1, _id: -1 },
  rating:  { averageRating: -1, numReviews: -1, _id: -1 },
};

const ref = (c) => c && { id: c._id, name: c.name, slug: c.slug };

// ProductSummary: الشكل اللي بيظهر في القوائم
const toPublic = (p) => ({
  id: p._id, name: p.name, slug: p.slug, sku: p.sku,
  image: p.images?.[0]?.url, images: p.images, brand: p.brand,
  category: ref(p.category),
  price: p.price,                               
  discountPrice: hasDiscount(p) ? p.discountPrice : null, 
  finalPrice: getFinalPrice(p),                     
  discountPercent: getDiscountPercent(p),
  stock: p.stock, inStock: p.stock > 0,
  rating: { average: p.averageRating ?? 0, count: p.numReviews ?? 0 },
  featured: !!p.featured,
});

// ProductDetail: الملخص + الوصف والـ tags والـ subcategory
const toDetail = (p) => ({
  ...toPublic(p),
  shortDescription: p.shortDescription, description: p.description, tags: p.tags,
  subcategory: ref(p.subcategory), metadata: p.metadata,
});

// GET /products
export const listProducts = handle(async (req, res) => {
  const { search, category, subcategory, brand, tags, minPrice, maxPrice, featured, sort, page, limit } = req.valid.query;
  const empty = () => res.json({ data: [], meta: pageMeta(0, page, limit) });   // مفيش نتايج = 200 مش error

  const match = { isActive: true };   // المنتجات غير النشطة ممنوعة في الـ public

  if (search) {   // بحث جزئي بدون حساسية لحالة الحروف
    const rx = new RegExp(escapeRegex(search), 'i');
    match.$or = [{ name: rx }, { brand: rx }, { tags: rx }, { shortDescription: rx }, { description: rx }];
  }

  // العميل بيبعت slug، والمنتج مخزّن فيه _id، فبنجيب الـ _id الأول
  let cat = null;
  if (category) {
    cat = await Category.findOne({ slug: category, isActive: true }).select('_id');
    if (!cat) return empty();
    match.category = cat._id;
  }
  if (subcategory) {
    const sub = await Category.findOne({
      slug: subcategory, isActive: true, parent: cat ? cat._id : { $ne: null },
    }).select('_id');
    if (!sub) return empty();
    match.subcategory = sub._id;
  }

  if (brand) match.brand = new RegExp(`^${escapeRegex(brand)}$`, 'i');
  if (featured !== undefined) match.featured = featured;
  if (tags) {   // tags=a,b : المنتج فيه أي واحد منهم (الـ tags متخزنة lowercase)
    const list = tags.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean).slice(0, 10);
    if (list.length) match.tags = { $in: list };
  }

  const price = {};
  if (minPrice !== undefined) price.$gte = minPrice;
  if (maxPrice !== undefined) price.$lte = maxPrice;

  // aggregation عشان فلتر السعر والترتيب يشتغلوا على السعر الفعلي (بعد الخصم)
  const [out] = await Product.aggregate([
    { $match: match },
    { $addFields: { finalPrice: EFFECTIVE_PRICE } },
    ...(Object.keys(price).length ? [{ $match: { finalPrice: price } }] : []),
    { $facet: {
        items: [{ $sort: SORTS[sort] }, { $skip: (page - 1) * limit }, { $limit: limit }, { $project: { reviews: 0 } }],
        total: [{ $count: 'n' }],
    } },
  ]);

  const items = await Product.populate(out.items, { path: 'category', select: 'name slug' });
  res.json({ data: items.map(toPublic), meta: pageMeta(out.total[0]?.n ?? 0, page, limit) });
});

// GET /products/:productId   (غير النشط أو مش موجود = 404)
export const getProduct = handle(async (req, res) => {
  const p = await Product.findOne({ _id: req.valid.params.productId, isActive: true })
    .select('-reviews').populate('category subcategory', 'name slug').lean();
  if (!p) throw httpError(404, 'NOT_FOUND', 'Product not found');
  res.json({ data: toDetail(p) });
});

// GET /products/:productId/related
// السياسة: نفس القسم، النشط فقط، من غير المنتج نفسه، الأعلى تقييماً الأول، وبحد أقصى limit
export const getRelated = handle(async (req, res) => {
  const src = await Product.findOne({ _id: req.valid.params.productId, isActive: true }).select('category');
  if (!src) throw httpError(404, 'NOT_FOUND', 'Product not found');

  const related = await Product.find({ isActive: true, _id: { $ne: src._id }, category: src.category })
    .select('-reviews').populate('category', 'name slug')
    .sort({ averageRating: -1, numReviews: -1, _id: 1 })
    .limit(req.valid.query.limit).lean();
  res.json({ data: related.map(toPublic) });
});

// GET /categories : الأقسام النشطة + عدد المنتجات النشطة في كل قسم (ممكن يبقى 0)
export const listCategories = handle(async (_req, res) => {
  const [cats, byCat, bySub] = await Promise.all([
    Category.find({ isActive: true }).sort({ name: 1, _id: 1 }).lean(),
    Product.aggregate([{ $match: { isActive: true } }, { $group: { _id: '$category', n: { $sum: 1 } } }]),
    Product.aggregate([{ $match: { isActive: true, subcategory: { $ne: null } } }, { $group: { _id: '$subcategory', n: { $sum: 1 } } }]),
  ]);
  const counts = new Map([...byCat, ...bySub].map((r) => [String(r._id), r.n]));
  res.json({
    data: cats.map((c) => ({
      id: c._id, name: c.name, slug: c.slug, parent: c.parent || null, count: counts.get(String(c._id)) ?? 0,
    })),
  });
});