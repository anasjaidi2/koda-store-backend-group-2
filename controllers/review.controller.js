import Product from '../models/Product.js';
import { httpError } from '../utils/httpError.js';

const handle = (fn) => (req, res, next) => fn(req, res, next).catch(next);

const pageMeta = (total, page, limit) =>
  ({ total, page, limit, totalPages: Math.ceil(total / limit), hasNext: page * limit < total });

// التقييم كما يظهر للعميل: المستخدم بـ id و username و avatar بس (من غير الإيميل)
const toReview = (r, user) => ({
  id: r._id,
  user: { id: user._id, username: user.username, avatar: user.avatar },
  rating: r.rating,
  comment: r.comment ?? '',
  createdAt: r.createdAt,
  updatedAt: r.updatedAt,
});

// ملخص التقييم: المتوسط والعدد (المتخزنين على المنتج) + توزيع النجوم
const summaryOf = (p) => {
  const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const r of p.reviews) distribution[Math.round(r.rating)] += 1;
  return { average: p.averageRating, count: p.numReviews, distribution };
};

// GET /products/:productId/reviews  (عام، للمنتج النشط بس)
export const listReviews = handle(async (req, res) => {
  const { page, limit } = req.valid.query;
  const p = await Product.findOne({ _id: req.valid.params.productId, isActive: true })
    .select('reviews averageRating numReviews').populate('reviews.user', 'username avatar').lean();
  if (!p) throw httpError(404, 'NOT_FOUND', 'Product not found');

  // الأحدث الأول، و _id للتعادل عشان الترتيب يبقى ثابت بين الصفحات
  const sorted = [...p.reviews].sort(
    (a, b) => new Date(b.createdAt) - new Date(a.createdAt) || String(b._id).localeCompare(String(a._id)),
  );
  res.json({
    data: sorted.slice((page - 1) * limit, page * limit).map((r) => toReview(r, r.user ?? {})),
    meta: pageMeta(sorted.length, page, limit),
    summary: summaryOf(p),
  });
});

// POST /products/:productId/reviews  (مسجّل دخول)
export const addReview = handle(async (req, res) => {
  const { rating, comment } = req.valid.body;   // user بييجي من التوكن، مش من الـ body
  const result = await Product.db.transaction(async (session) => {
    const product = await Product.findOne({ _id: req.valid.params.productId, isActive: true }).session(session);
    if (!product) throw httpError(404, 'NOT_FOUND', 'Product not found');

    // تقييم واحد لكل مستخدم في المنتج
    if (product.reviews.some((r) => String(r.user) === String(req.user._id))) {
      throw httpError(409, 'REVIEW_EXISTS', 'You have already reviewed this product');
    }

    product.reviews.push({ user: req.user._id, rating, comment });
    // الـ hook في الموديل بيشغّل calcAverageRating() لأن reviews اتغيّرت.
    // validateModifiedOnly: التقييم ميتوقفش بسبب حقل تاني في المنتج مش بتاعه.
    await product.save({ session, validateModifiedOnly: true });

    const created = product.reviews[product.reviews.length - 1];
    return { data: toReview(created, req.user), summary: summaryOf(product) };
  });
  res.status(201).json(result);
});

// DELETE /products/:productId/reviews/:reviewId  (صاحب التقييم أو admin)
export const deleteReview = handle(async (req, res) => {
  const { productId, reviewId } = req.valid.params;
  const result = await Product.db.transaction(async (session) => {
    const product = await Product.findById(productId).session(session);
    if (!product) throw httpError(404, 'NOT_FOUND', 'Product not found');

    const review = product.reviews.id(reviewId);
    if (!review) throw httpError(404, 'NOT_FOUND', 'Review not found');

    const isOwner = String(review.user) === String(req.user._id);
    if (!isOwner && req.user.role !== 'admin') {
      throw httpError(403, 'FORBIDDEN', 'You can only delete your own review');
    }

    product.reviews.pull(reviewId);
    // الـ hook بيعيد الحساب حتى لو ده آخر تقييم (المتوسط والعدد بيرجعوا 0)
    await product.save({ session, validateModifiedOnly: true });

    return { data: { id: reviewId }, summary: summaryOf(product) };
  });
  res.json(result);
});