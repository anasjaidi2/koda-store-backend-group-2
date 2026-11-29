
const cloudinary = require("../config/cloudinary");

const uploadImage = (fileBuffer) => {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: "koda-store/products",
        resource_type: "image",
      },
      (error, result) => {
        if (error) {
          return reject(new Error("Image upload failed"));
        }

        resolve({
          public_id: result.public_id,
          url: result.secure_url,
        });
      }
    );

    stream.end(fileBuffer);
  });
};

const deleteImage = async (public_id) => {
  try {
    const result = await cloudinary.uploader.destroy(public_id, {
      resource_type: "image",
    });

    if (result.result !== "ok" && result.result !== "not found") {
      throw new Error("Image deletion failed");
    }

    return result;
  } catch (error) {
    throw new Error("Image deletion failed");
  }
};

module.exports = {
  uploadImage,
  deleteImage,
};
