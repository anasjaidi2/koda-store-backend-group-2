
const cloudinary = require("../config/cloudinary");

const uploadImage = (file) => {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: "koda-store/products",
        resource_type: "image",
      },
      (error, result) => {
        if (error) {
          return reject(error);
        }

        resolve({
          public_id: result.public_id,
          url: result.secure_url,
        });
      }
    );

    stream.end(file.buffer);
  });
};


const deleteImage = async (publicId) => {
  return await cloudinary.uploader.destroy(publicId);
};

const deleteImages = async (images) => {
  const deletePromises = images.map((image) =>
    cloudinary.uploader.destroy(image.public_id)
  );

  return Promise.all(deletePromises);
};

module.exports = {
  uploadImage,
    deleteImage,
    deleteImages,
};
