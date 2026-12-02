import { v2 as cloudinary } from 'cloudinary';


const ensureCloudinaryConfigured = () => {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    const err = new Error('Media upload service is not configured');
    err.statusCode = 503;
    err.code = 'MEDIA_SERVICE_UNAVAILABLE';
    throw err;
  }

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret
  });
};

// رفع ملف صورة واحد من الذاكرة إلى Cloudinary وإرجاع public_id و url
const uploadSingleBuffer = (buffer, folder = 'koda-store/products') =>
  new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: 'image'
      },
      (error, result) => {
        if (error || !result) {
          const uploadErr = new Error('Failed to upload image to cloud storage');
          uploadErr.statusCode = 502;
          uploadErr.code = 'CLOUDINARY_UPLOAD_FAILED';
          return reject(uploadErr);
        }
        return resolve({
          public_id: result.public_id,
          url: result.secure_url
        });
      }
    );

    uploadStream.end(buffer);
  });

// رفع مصفوفة من ملفات Multer إلى Cloudinary
export const uploadProductImages = async (files = [], folder = 'koda-store/products') => {
  if (!Array.isArray(files) || files.length === 0) return [];
  ensureCloudinaryConfigured();

  const uploaded = [];
  for (const file of files) {
    const item = await uploadSingleBuffer(file.buffer, folder);
    uploaded.push(item);
  }
  return uploaded;
};

export const deleteProductImagesFromCloudinary = async (images = []) => {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret || !Array.isArray(images) || images.length === 0) {
    return;
  }

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret
  });

  const publicIds = images
    .map((img) => img?.public_id)
    .filter((id) => typeof id === 'string' && id.trim().length > 0);

  if (publicIds.length === 0) return;

  await Promise.allSettled(
    publicIds.map((publicId) => cloudinary.uploader.destroy(publicId, { resource_type: 'image' }))
  );
};