import Product from '../models/Product.js';
import Category from '../models/Category.js';

// بتحوّل الرموز الخاصة في الـ regex لنص عادي، عشان اللي يكتب "a.*" في البحث
// ميتفسرش كـ regex (حماية من regex injection)
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// الترتيب الثابت (deterministic): دايماً بنضيف _id في الآخر.
// ملحوظة: الترتيب بالسعر حالياً على price (السعر الأصلي)، مش على السعر بعد الخصم.
const SORTS = {
  newest:      { createdAt: -1, _id: -1 },
  price_asc:   { price: 1, _id: 1 },
  price_desc:  { price: -1, _id: -1 },
  name_asc:    { name: 1, _id: 1 },
  rating_desc: { averageRating: -1, numReviews: -1, _id: 1 },
};

// الشكل اللي العميل بيشوفه. بنختار الحقول بإيدينا بدل ما نرجّع الـ document الخام
// (عشان منكشفش حقول داخلية زي createdBy و __v، ولا مصفوفة reviews كاملة).
const toPublic = (p) => ({
  id: p._id,
  name: p.name,
  slug: p.slug,
  sku: p.sku,
  image: p.images?.[0]?.url,
  images: p.images,
  brand: p.brand,
  category: p.category && { name: p.category.name, slug: p.category.slug },

  // الأسعار
  price: p.price,
  discountPrice: p.discountPrice ?? null,
  finalPrice: p.discountPrice ?? p.price,
  // نسبة الخصم محسوبة (مش متخزنة) عشان متحصلش تناقض بين الأرقام
  discountPercent:
    p.discountPrice != null && p.discountPrice < p.price
      ? Math.round((1 - p.discountPrice / p.price) * 100)
      : 0,

  stock: p.stock,
  inStock: p.stock > 0,

  // التقييم: القيم دي بتتحسب في الموديل من مصفوفة reviews
  rating: { average: p.averageRating ?? 0, count: p.numReviews ?? 0 },
  featured: !!p.featured,
});

// GET /api/products
export const listProducts = async (req, res, next) => {
  try {
    // القيم جاية من req.valid (بعد Joi: أنواعها صح والافتراضيات اتضافت)
    const { q, category, brand, minPrice, maxPrice, featured, inStock, sort, page, limit } =
      req.valid.query;

    // المنتجات غير النشطة مستبعدة دايماً من الـ public API
    const filter = { isActive: true };

    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      filter.$or = [{ name: rx }, { brand: rx }, { description: rx }];
    }

    // العميل بيبعت slug القسم، لكن المنتج مخزّن فيه _id القسم،
    // فبندوّر على القسم الأول ونجيب الـ _id بتاعه
    if (category) {
      const cat = await Category.findOne({ slug: category, isActive: true }).select('_id');
      if (!cat) {
        // قسم مش موجود = نتيجة فاضية (مش error)
        return res.json({
          data: [],
          meta: { total: 0, page, limit, totalPages: 0, hasNext: false },
        });
      }
      filter.category = cat._id;
    }

    if (brand) filter.brand = new RegExp(`^${escapeRegex(brand)}$`, 'i');
    if (featured !== undefined) filter.featured = featured;
    if (inStock === true) filter.stock = { $gt: 0 };

    // ملحوظة: فلتر السعر حالياً على price (السعر الأصلي)، مش على السعر بعد الخصم
    if (minPrice !== undefined || maxPrice !== undefined) {
      filter.price = {};
      if (minPrice !== undefined) filter.price.$gte = minPrice;
      if (maxPrice !== undefined) filter.price.$lte = maxPrice;
    }

    // Promise.all: بينفذ الاتنين في نفس الوقت (المنتجات + العدد الكلي بنفس الفلاتر)
    // .select('-reviews'): بنستبعد مصفوفة التقييمات لأنها ممكن تكبر ومش بنعرضها في القائمة
    const [items, total] = await Promise.all([
      Product.find(filter)
        .select('-reviews')
        .populate('category', 'name slug')
        .sort(SORTS[sort])
        .skip((page - 1) * limit)   // الـ paging: نتخطى الصفحات اللي قبلها
        .limit(limit)
        .lean(),
      Product.countDocuments(filter),
    ]);

    res.json({
      data: items.map(toPublic),
      meta: { total, page, limit, totalPages: Math.ceil(total / limit), hasNext: page * limit < total },
    });
  } catch (err) { next(err); }
};

// GET /api/products/:slug
// بندوّر بـ isActive: true، فالمنتج المخفي بيرجّع 404 (مفيش تسريب)
export const getProduct = async (req, res, next) => {
  try {
    const product = await Product.findOne({ slug: req.valid.params.slug, isActive: true })
      .select('-reviews')
      .populate('category', 'name slug')
      .lean();

    if (!product) return res.status(404).json({ status: 'fail', message: 'Product not found' });
    res.json({ data: toPublic(product) });
  } catch (err) { next(err); }
};

// GET /api/products/:slug/related
// منتجات من نفس القسم (من غير المنتج نفسه)، الأعلى تقييماً الأول، بحد أقصى 8
export const getRelated = async (req, res, next) => {
  try {
    const product = await Product.findOne({ slug: req.valid.params.slug, isActive: true })
      .select('category');
    if (!product) return res.status(404).json({ status: 'fail', message: 'Product not found' });

    const related = await Product.find({
      isActive: true,
      _id: { $ne: product._id },
      category: product.category,
    })
      .select('-reviews')
      .populate('category', 'name slug')
      .sort({ averageRating: -1, _id: 1 })
      .limit(8)
      .lean();

    res.json({ data: related.map(toPublic) });
  } catch (err) { next(err); }
};

// GET /api/products/categories
// الأقسام النشطة بس. parent بيفرّق الرئيسي (null) عن الفرعي.
export const listCategories = async (_req, res, next) => {
  try {
    const cats = await Category.find({ isActive: true }).sort({ name: 1, _id: 1 }).lean();
    res.json({
      data: cats.map((c) => ({ id: c._id, name: c.name, slug: c.slug, parent: c.parent || null })),
    });
  } catch (err) { next(err); }
};