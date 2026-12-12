// التحقق بـ Joi. أي خطأ validation (query أو params أو body) = 422 بالشكل المشترك:
// { error: { code: 'VALIDATION_ERROR', message, fields } }. الـ params الزيادة بتتتجاهل.
export const validate = (schema, source = 'query') => (req, res, next) => {
  const { value, error } = schema.validate(req[source] ?? {}, { abortEarly: false, allowUnknown: true });
  if (error) {
    const fields = {};
    for (const d of error.details) (fields[d.path.join('.') || source] ??= []).push(d.message);
    return res.status(422).json({
      error: { code: 'VALIDATION_ERROR', message: 'Please check the submitted fields.', fields },
    });
  }
  req.valid = { ...(req.valid || {}), [source]: value };  
  next();
};