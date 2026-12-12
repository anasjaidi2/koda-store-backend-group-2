// قاعدة السعر الفعلي (مكان واحد بس). أي موديول تاني (الكارت، الطلبات) لازم يستخدمها.
// لو الخصم صفر أو مش موجود أو مش أقل من السعر: العميل بيدفع السعر الأصلي ونسبة الخصم صفر.
export const hasDiscount = (p) =>
  typeof p.discountPrice === 'number' && p.discountPrice > 0 && p.discountPrice < p.price;

// السعر اللي العميل هيدفعه فعلاً
export const getFinalPrice = (p) => (hasDiscount(p) ? p.discountPrice : p.price);

// نسبة الخصم (محسوبة مش متخزنة)
export const getDiscountPercent = (p) =>
  hasDiscount(p) ? Math.round((1 - p.discountPrice / p.price) * 100) : 0;



// Shared Cart and Order pricing calculation
export const calculatePricing = (items = [], coupon = null) => {
    const subtotal = Math.round(
        (items.reduce((sum, item) => sum + item.price * item.quantity, 0)
            + Number.EPSILON) * 100
    ) / 100;

    const shippingFee = subtotal >= 1000 ? 0 : 50;
    const tax = Math.round((subtotal * 0.14 + Number.EPSILON) * 100) / 100;

    let discountAmount = 0;

    if (coupon?.discountType === "percentage") {
        discountAmount = subtotal * (coupon.discountValue / 100);
    } else if (coupon?.discountType === "fixed") {
        discountAmount = Math.min(coupon.discountValue, subtotal);
    }

    discountAmount = Math.round(
        (discountAmount + Number.EPSILON) * 100
    ) / 100;

    const total = Math.round(
        (subtotal + shippingFee + tax - discountAmount + Number.EPSILON) * 100
    ) / 100;

    return { subtotal, shippingFee, tax, discountAmount, total };
};