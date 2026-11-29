import Product from '../models/Product.js';

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// ترتيب ثابت (نفس فكرة الـ public: _id في الآخر)
const ADMIN_SORTS = {
  newest:     { createdAt: -1, _id: -1 },
  oldest:     { createdAt: 1, _id: 1 },
  price_asc:  { price: 1, _id: 1 },
  price_desc: { price: -1, _id: -1 },
  name_asc:   { name: 1, _id: 1 },
  stock_asc:  { stock: 1, _id: 1 },
};

const stockStatus = (stock) => (stock > 0 ? 'in_stock' : 'out_of_stock');

// الصف المختصر اللي بيظهر في جدول الداشبورد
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
  originalPrice: p.originalPrice,
  stock: p.stock,
  stockStatus: stockStatus(p.stock),
  isFeatured: p.isFeatured,
  isActive: p.isActive,
  createdAt: p.createdAt,
});

// GET /api/admin/products
// الفرق عن الـ public: بيشوف المنتجات غير النشطة كمان (وممكن يفلتر بيها)، وفيه عدّادات.
export const adminListProducts = async (req, res, next) => {
  try {
    const { q, category, subcategory, isActive, featured, stockStatus: ss, sort, page, limit } =
      req.valid.query;

    // "base": الفلاتر المشتركة (بحث + قسم + active).
    // بتتطبق على القائمة وعلى العدّادات الثلاثة.
    const base = {};
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      base.$or = [{ name: rx }, { sku: rx }, { brand: rx }];
    }
    if (category) base.category = category;
    if (subcategory) base.subcategory = subcategory;
    if (isActive !== undefined) base.isActive = isActive;

    // "listFilter": base + فلاتر التابات (featured / stockStatus).
    // بتتطبق على القائمة والـ total بس، ومش على العدّادات.
    // السبب: لو العدّادات اتأثرت بالتاب المختار، لما تدوس "Out of Stock" باقي التابات هتبقى 0.
    const listFilter = { ...base };
    if (featured !== undefined) listFilter.isFeatured = featured;
    if (ss === 'in_stock') listFilter.stock = { $gt: 0 };
    if (ss === 'out_of_stock') listFilter.stock = { $lte: 0 };   // $lte: 0 عشان أي stock صفر أو أقل = خلصان

    // 5 queries في نفس الوقت: القائمة + total + العدّادات (Featured / In Stock / Out of Stock)
    const [items, total, featuredCount, inStockCount, outOfStockCount] = await Promise.all([
      Product.find(listFilter)
        .populate('category subcategory', 'name slug')
        .sort(ADMIN_SORTS[sort])
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Product.countDocuments(listFilter),
      Product.countDocuments({ ...base, isFeatured: true }),
      Product.countDocuments({ ...base, stock: { $gt: 0 } }),
      Product.countDocuments({ ...base, stock: { $lte: 0 } }),
    ]);

    res.json({
      data: items.map(toAdminRow),
      meta: { total, page, limit, totalPages: Math.ceil(total / limit), hasNext: page * limit < total },
      counts: { featured: featuredCount, inStock: inStockCount, outOfStock: outOfStockCount },
    });
  } catch (err) { next(err); }
};

// GET /api/admin/products/:id
// تفاصيل كاملة (detail projection) بما فيها المنتجات غير النشطة وبيانات اللي أنشأ المنتج
export const adminGetProduct = async (req, res, next) => {
  try {
    const p = await Product.findById(req.valid.params.id)
      .populate('category subcategory', 'name slug')
      .populate('createdBy', 'name email')   // محتاج User model مسجّل باسم 'User'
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
        rating: { average: p.ratingAvg, count: p.ratingCount },
        createdBy: p.createdBy,
        updatedAt: p.updatedAt,
      },
    });
  } catch (err) { next(err); }
};