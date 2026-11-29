import mongoose from 'mongoose';
import { makeSlug } from '../utils/slug.js';
import Category from './Category.js';

const { ObjectId } = mongoose.Schema.Types;

// Sanitization: بتشيل أي HTML tags من النصوص عشان محدش يخزّن كود أو markup في الاسم/الوصف
const stripTags = (v) => (typeof v === 'string' ? v.replace(/<[^>]*>/g, '').trim() : v);

const productSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 150, set: stripTags },
  slug: { type: String, unique: true, index: true },   // بيتولّد في الـ hook اللي تحت
  shortDescription: { type: String, trim: true, maxlength: 300, set: stripTags },
  description: { type: String, trim: true, maxlength: 5000, set: stripTags },

  // كود المنتج الداخلي (مثلاً TOM-001): فريد، ودايماً بيتخزن بحروف كبيرة
  sku: { type: String, required: true, unique: true, uppercase: true, trim: true },

  price: { type: Number, required: true, min: 0 },
  originalPrice: {
    type: Number,
    min: 0,
    // السعر قبل الخصم: لازم يكون أكبر من أو يساوي السعر الحالي (أو فاضي)
    validate: {
      validator(v) { return v == null || v >= this.price; },
      message: 'originalPrice must be greater than or equal to price',
    },
  },

  // ملكية الـ stock مشتركة مع.
  // متخصمش منه من هنا. الخصم والحجز بيتعملوا هناك بشكل ذري (مثلاً $inc مع شرط).
  stock: { type: Number, default: 0, min: 0, validate: Number.isInteger },

  images: [{
    url: { type: String, required: true },
    publicId: String,   // معرّف Cloudinary، محتاجينه نمسح الصورة لما المنتج يتمسح
    alt: String,
  }],

  category: { type: ObjectId, ref: 'Category', required: true },
  subcategory: { type: ObjectId, ref: 'Category', default: null },   // لازم تكون تابعة لـ category (بنتأكد في الـ hook)
  brand: { type: String, trim: true, set: stripTags },

  // بتتنضّف عند الحفظ: trim + حروف صغيرة + شيل المكرر + شيل الفاضي
  tags: {
    type: [String],
    set: (arr) => [...new Set((arr || []).map((t) => String(t).trim().toLowerCase()).filter(Boolean))],
  },

  isFeatured: { type: Boolean, default: false },
  isActive: { type: Boolean, default: true },   // المنتج غير النشط ممنوع يظهر في أي public route
  createdBy: { type: ObjectId, ref: 'User', required: true },

  // بيتحدثوا من موديول الريفيوهات . مخزنين هنا عشان الترتيب بالتقييم يفضل سريع.
  ratingAvg: { type: Number, default: 0, min: 0, max: 5 },
  ratingCount: { type: Number, default: 0, min: 0 },

  // بيانات الـ SEO
  metadata: {
    title: { type: String, trim: true },
    description: { type: String, trim: true },
    keywords: [{ type: String, trim: true }],
  },
}, { timestamps: true });

// الـ Indexes: كل واحد بيخدم query بنشغّله فعلاً في الـ controllers
productSchema.index({ isActive: 1, category: 1, price: 1 });        // الـ public list: قسم + نطاق سعر
productSchema.index({ isActive: 1, isFeatured: 1, createdAt: -1 }); // المميز، الأحدث الأول
productSchema.index({ brand: 1 });                                  // فلتر الـ brand
productSchema.index({ tags: 1 });                                   // البحث بالـ tags

// بيشتغل قبل الـ validation في كل حفظ.
productSchema.pre('validate', async function () {
  // 1) نولّد الـ slug عند الإنشاء أو لما الاسم يتغيّر
  if (!this.slug || this.isModified('name')) {
    this.slug = await makeSlug(this.constructor, this.name, this._id);
  }

  // 2) الـ category لازم تكون موجودة فعلاً في الداتابيز
  if (this.category && (this.isNew || this.isModified('category'))) {
    const exists = await Category.exists({ _id: this.category });
    if (!exists) this.invalidate('category', 'category does not exist');
  }

  // 3) الـ subcategory لازم تكون تابعة للـ category المختارة
  //    (يمنع مثلاً قسم "Fruits" مع قسم فرعي تابع لـ "Vegetables")
  if (this.subcategory) {
    const sub = await Category.findById(this.subcategory).select('parent');
    if (!sub || String(sub.parent) !== String(this.category)) {
      this.invalidate('subcategory', 'Subcategory must belong to the specified category');
    }
  }
});

export default mongoose.models.Product || mongoose.model('Product', productSchema);