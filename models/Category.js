import mongoose from 'mongoose';
import { makeSlug } from '../utils/slug.js';

const categorySchema = new mongoose.Schema({
    name: {type: String, required: true, trim: true, minlength: 2, maxlength: 80},
    slug: {type: String, unique: true, index: true},

    // القسم الفرعي (subcategory) هو قسم عادي ليه parent:
    //   Vegetables (parent: null)
    //     └── Leafy (parent: _id بتاع Vegetables)
    parent: {type: mongoose.Schema.Types.ObjectId, ref: 'Category', default: null},

    // الأقسام غير النشطة بتتخفي من الـ public API
    isActive: {type: Boolean, default: true},
}, {timestamps: true});

// بيولّد الـ slug تلقائي (عند الإنشاء أو لما الاسم يتغيّر).
categorySchema.pre('validate', async function () {
  if (!this.slug || this.isModified('name')) {
    this.slug = await makeSlug(this.constructor, this.name, this._id);
  }
});

// "mongoose.models.Category ||" بتمنع OverwriteModelError لو الملف اتحمّل مرتين (زي في الـ tests)
export default mongoose.models.Category || mongoose.model('Category', categorySchema);