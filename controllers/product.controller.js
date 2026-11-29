import Product from '../models/Product.js';
import Category from '../models/Category.js';

// بتحوّل الرموز الخاصة في الـ regex لنص عادي، عشان اللي يكتب "a.*" في البحث
// ميتفسرش كـ regex (حماية من regex injection)
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// الترتيب الثابت (deterministic): دايماً بنضيف _id في الآخر.
// من غيره، المنتجات اللي ليها نفس السعر مثلاً ترتيبها مش مضمون،
// وممكن منتج يظهر في صفحتين مختلفتين أو يختفي بين الصفحات.
const SORTS = {
  newest:      { createdAt: -1, _id: -1 },
  price_asc:   { price: 1, _id: 1 },
  price_desc:  { price: -1, _id: -1 },
  name_asc:    { name: 1, _id: 1 },
  rating_desc: { ratingAvg: -1, ratingCount: -1, _id: 1 },
};

// الشكل اللي العميل بيشوفه. بنختار الحقول بإيدينا بدل ما نرجّع الـ document الخام
// (عشان منكشفش حقول داخلية زي createdBy و __v).
const toPublic = (p) => ({
  id: p._id,
  name: p.name,
  slug: p.slug,
  sku: p.sku,
  image: p.images?.[0]?.url,
  images: p.images,
  brand: p.brand,
  category: p.category && { name: p.category.name, slug: p.category.slug },
  price: p.price,
  originalPrice: p.originalPrice,
  // نسبة الخصم محسوبة (مش متخزنة) عشان متحصلش تناقض بين الأرقام
  discountPercent:
    p.originalPrice > p.price ? Math.round((1 - p.price / p.originalPrice) * 100) : 0,
  stock: p.stock,
  inStock: p.stock > 0,
  rating: { average: p.ratingAvg ?? 0, count: p.ratingCount ?? 0 },
  isFeatured: !!p.isFeatured,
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
      const rx = new RegExp(escapeRegex(q), 'i');   // 'i' = من غير حساسية لحالة الحروف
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
    if (featured !== undefined) filter.isFeatured = featured;
    if (inStock === true) filter.stock = { $gt: 0 };

    if (minPrice !== undefined || maxPrice !== undefined) {
      filter.price = {};
      if (minPrice !== undefined) filter.price.$gte = minPrice;
      if (maxPrice !== undefined) filter.price.$lte = maxPrice;
    }

    // Promise.all: بينفذ الاتنين في نفس الوقت (المنتجات + العدد الكلي بنفس الفلاتر)
    // .lean() بيرجّع objects عادية بدل Mongoose documents (أسرع، وإحنا بنقرا بس)
    const [items, total] = await Promise.all([
      Product.find(filter)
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
      _id: { $ne: product._id },   // مش المنتج نفسه
      category: product.category,
    })
      .populate('category', 'name slug')
      .sort({ ratingAvg: -1, _id: 1 })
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