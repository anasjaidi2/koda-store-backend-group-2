// قاعدة السعر الفعلي (مكان واحد بس). أي موديول تاني (الكارت، الطلبات) لازم يستخدمها.
// لو الخصم صفر أو مش موجود أو مش أقل من السعر: العميل بيدفع السعر الأصلي ونسبة الخصم صفر.
export const hasDiscount = (p) =>
  typeof p.discountPrice === 'number' && p.discountPrice > 0 && p.discountPrice < p.price;

// السعر اللي العميل هيدفعه فعلاً
export const getFinalPrice = (p) => (hasDiscount(p) ? p.discountPrice : p.price);

// نسبة الخصم (محسوبة مش متخزنة)
export const getDiscountPercent = (p) =>
  hasDiscount(p) ? Math.round((1 - p.discountPrice / p.price) * 100) : 0;
// قاعدة السعر الفعلي (مكان واحد بس). أي موديول تاني (الكارت، الطلبات) لازم يستخدمها.
// لو الخصم صفر أو مش موجود أو مش أقل من السعر: العميل بيدفع السعر الأصلي ونسبة الخصم صفر.
export const hasDiscount = (p) =>
  typeof p.discountPrice === 'number' && p.discountPrice > 0 && p.discountPrice < p.price;

// السعر اللي العميل هيدفعه فعلاً
export const getFinalPrice = (p) => (hasDiscount(p) ? p.discountPrice : p.price);

// نسبة الخصم (محسوبة مش متخزنة)
export const getDiscountPercent = (p) =>
  hasDiscount(p) ? Math.round((1 - p.discountPrice / p.price) * 100) : 0;