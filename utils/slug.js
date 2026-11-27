/**
 * بتعمل slug فريد من نص (غالباً اسم المنتج) ينفع يتحط في اللينك:
 *   "Fresh Tomato" -> "fresh-tomato"
 * لو الـ slug موجود قبل كده بتزوّد رقم في آخره:
 *   "fresh-tomato-1", "fresh-tomato-2", ...
 *
 * @param Model   الـ model اللي بنفحص عليه التكرار (Product أو Category)
 * @param text    النص الأصلي (الاسم)
 * @param selfId  _id بتاع الـ document نفسه، عشان لما نعدّل منتج موجود
 *                ميعتبرش نفسه متكرر ويغيّر الـ slug بتاعه من غير سبب
 */
export const makeSlug = async (Model, text, selfId) => {
    const base = String(text ?? '')
        .toLowerCase().trim()
        // نسيب الحروف الإنجليزي والأرقام و"_" والحروف العربي، وأي حاجة تانية تتحول لـ "-"
        .replace(/[^\w\u0600-\u06FF]+/g, '-')
        // نشيل الشرطات من أول وآخر النص، ولو مفضلش حاجة نستخدم "item"
        .replace(/^-+|-+$/g, '') || 'item';

    let slug = base;
    let i = 1;
    // نكرر لحد ما نلاقي slug فاضي (apple, apple-1, apple-2, ...)
    while (await Model.exists({
        slug,
        ...(selfId == null ? {} : { _id: { $ne: selfId } }),
    })) {
        slug = `${base}-${i++}`;
    }
    return slug;
};