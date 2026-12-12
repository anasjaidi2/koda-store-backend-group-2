import mongoose from 'mongoose';
import { makeSlug } from '../utils/slug.js';
import { getFinalPrice } from '../utils/pricing.js';
import Category from './Category.js';

const { ObjectId } = mongoose.Schema.Types;

// Sanitization: بتشيل أي HTML tags من النصوص عشان محدش يخزّن كود أو markup في الاسم/الوصف
const stripTags = (v) => (typeof v === 'string' ? v.replace(/<[^>]*>/g, '').trim() : v);

// ---------- التقييم الواحد (subdocument جوه المنتج) ----------
const reviewSchema = new mongoose.Schema({
  user: { type: ObjectId, ref: 'User', required: true },
  rating: { type: Number, required: true, min: 1, max: 5 },   // من 1 إلى 5
  comment: { type: String, trim: true, maxlength: 1000, set: stripTags },
}, { timestamps: true });

const productSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 200, set: stripTags },
  slug: { type: String, unique: true, index: true },   // بيتولّد تلقائي في الـ hook اللي تحت
  shortDescription: { type: String, required: true, trim: true, maxlength: 500, set: stripTags },
  description: { type: String, required: true, trim: true, maxlength: 5000, set: stripTags },

  // SKU اختياري (كود المنتج الداخلي). بنحوّله لحروف كبيرة، والقيمة الفاضية بتتحوّل لـ undefined.
  sku: {
    type: String,
    unique: true,
    sparse: true,
    set: (v) => (typeof v === 'string' && v.trim() ? v.trim().toUpperCase() : undefined),
  },

  // الأسعار
  price: { type: Number, required: true, min: 0 },
  discountPrice: {
    type: Number,
    min: 0,
    validate: {
      validator(v) { return v == null || v <= this.price; },
      message: 'discountPrice must be less than or equal to price',
    },
  },

  // المخزون: متخصمش منه من هنا. الخصم والحجز بيتعملوا في موديول المخزون بشكل ذري ($inc مع شرط).
  stock: { type: Number, default: 0, min: 0, validate: Number.isInteger },

  // لازم صورة واحدة على الأقل. شكل الصورة: { public_id, url }
  images: {
    type: [{
      public_id: { type: String, required: true },
      url: { type: String, required: true },
    }],
    validate: {
      validator: (arr) => Array.isArray(arr) && arr.length >= 1,
      message: 'at least one image is required',
    },
  },

  // التصنيف: category لازم تكون موجودة، و subcategory لازم تكون تابعة لـ category (بنتأكد في الـ hook)
  category: { type: ObjectId, ref: 'Category', required: true },
  subcategory: { type: ObjectId, ref: 'Category', default: null },
  brand: { type: String, trim: true, set: stripTags },

  // بتتنضّف عند الحفظ: trim + حروف صغيرة + شيل المكرر + شيل الفاضي
  tags: {
    type: [String],
    set: (arr) => [...new Set((arr || []).map((t) => String(t).trim().toLowerCase()).filter(Boolean))],
  },

  featured: { type: Boolean, default: false },   // منتج مميز
  isActive: { type: Boolean, default: true },    // المنتج غير النشط ممنوع يظهر في أي public route
  createdBy: { type: ObjectId, ref: 'User', required: true },

  // التقييمات: averageRating و numReviews بيتحسبوا تلقائي من reviews (calcAverageRating)
  reviews: { type: [reviewSchema], default: [] },
  averageRating: { type: Number, default: 0, min: 0, max: 5 },
  numReviews: { type: Number, default: 0, min: 0 },

  // بيانات الـ SEO
  metadata: {
    title: { type: String, trim: true },
    description: { type: String, trim: true },
    keywords: [{ type: String, trim: true }],
  },
}, { timestamps: true });

// الـ Indexes: كل واحد بيخدم query بنشغّله فعلاً في الـ controllers
productSchema.index({ isActive: 1, category: 1, price: 1 });  
productSchema.index({ isActive: 1, featured: 1, createdAt: -1 });
productSchema.index({ brand: 1 });    
productSchema.index({ tags: 1 }); 

// ---------- الـ Index للبحث النصّي (text search) ----------
productSchema.index(
  { name: 'text', brand: 'text', tags: 'text', shortDescription: 'text', description: 'text' },
  {
    name: 'product_text_search',
    weights: { name: 10, brand: 5, tags: 5, shortDescription: 2, description: 1 },
    default_language: 'none',
  }
);


productSchema.methods.calcAverageRating = function () {
  const count = this.reviews.length;
  const sum = this.reviews.reduce((acc, r) => acc + r.rating, 0);
  this.numReviews = count;
  this.averageRating = count === 0 ? 0 : Math.round((sum / count) * 10) / 10;
  return this.averageRating;
};

productSchema.virtual('finalPrice').get(function () {
  return getFinalPrice(this);
});

productSchema.pre('validate', async function () {
  // 1) نعيد حساب التقييم عند الإنشاء أو لما reviews تتغيّر (إضافة / مسح / تعديل)
  if (this.isNew || this.isModified('reviews')) this.calcAverageRating();

    // تقييم واحد لكل مستخدم في المنتج الواحد
  if (this.isModified('reviews')) {
    const users = this.reviews.map((r) => String(r.user));
    if (new Set(users).size !== users.length) this.invalidate('reviews', 'A user can review a product only once');
  }

  // 2) نولّد الـ slug عند الإنشاء أو لما الاسم يتغيّر
  if (!this.slug || this.isModified('name')) {
    this.slug = await makeSlug(this.constructor, this.name, this._id);
  }

  // 3) الـ category لازم تكون موجودة فعلاً في الداتابيز
  if (this.category && (this.isNew || this.isModified('category'))) {
    const exists = await Category.exists({ _id: this.category });
    if (!exists) this.invalidate('category', 'category does not exist');
  }

  // 4) الـ subcategory لازم تكون تابعة للـ category المختارة
  if (this.subcategory) {
    const sub = await Category.findById(this.subcategory).select('parent');
    if (!sub || String(sub.parent) !== String(this.category)) {
      this.invalidate('subcategory', 'Subcategory must belong to the specified category');
    }
  }
});

export default mongoose.models.Product || mongoose.model('Product', productSchema);