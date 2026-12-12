import multer from 'multer';

// الأنواع المسموحة لصور المنتجات
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif'
]);

// الحد الأقصى لحجم الصورة الواحدة (5 ميجابايت) والحد الأقصى لعدد الصور (5)
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const MAX_FILES_COUNT = 5;

const storage = multer.memoryStorage();

// فلترة الملفات المرفوعة لرفض أي ملف غير صورة
const fileFilter = (_req, file, cb) => {
  if (ALLOWED_MIME_TYPES.has(file.mimetype)) {
    return cb(null, true);
  }
  const err = new Error('Only JPEG, PNG, WebP, and GIF image files are allowed');
  err.statusCode = 400;
  err.code = 'INVALID_FILE_TYPE';
  return cb(err, false);
};

const uploader = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: MAX_FILES_COUNT
  }
});

// ميدلوير استقبال صور المنتجات وتحويل أخطاء Multer إلى استجابة واضحة
export const uploadProductImagesMiddleware = (req, res, next) => {
  uploader.array('images', MAX_FILES_COUNT)(req, res, (err) => {
    if (!err) return next();

    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
          error: {
            code: 'FILE_TOO_LARGE',
            message: 'Each image must be 5MB or smaller'
          }
        });
      }
      if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') {
        return res.status(400).json({
          error: {
            code: 'TOO_MANY_FILES',
            message: `You can upload up to ${MAX_FILES_COUNT} images at a time`
          }
        });
      }
      return res.status(400).json({
        error: {
          code: 'UPLOAD_ERROR',
          message: err.message
        }
      });
    }

    const status = err.statusCode || 400;
    return res.status(status).json({
      error: {
        code: err.code || 'INVALID_UPLOAD',
        message: err.message || 'Invalid image upload'
      }
    });
  });
};