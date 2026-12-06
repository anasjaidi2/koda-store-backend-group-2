// التحقق بـ Joi. الخطأ بالشكل المعتمد في العقد: { error: { code, message, fields } }.
// 400 للـ query/params، و422 لأخطاء حقول الـ body. الـ params الزيادة بتتتجاهل (allowUnknown).
export const validate = (schema, source = 'query') => (req, res, next) => {
  const { value, error } = schema.validate(req[source] ?? {}, { abortEarly: false, allowUnknown: true });
  if (error) {
    const fields = {};
    for (const d of error.details) (fields[d.path.join('.') || source] ??= []).push(d.message);
    return res.status(source === 'body' ? 422 : 400).json({
      error: { code: 'VALIDATION_ERROR', message: 'Please check the submitted fields.', fields },
    });
  }
  req.valid = { ...(req.valid || {}), [source]: value }; 
  next();
};