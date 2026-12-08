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