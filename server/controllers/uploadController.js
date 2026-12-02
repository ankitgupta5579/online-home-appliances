const cloudinary = require("../config/cloudinary");
const Product = require("../models/Product");
const streamifier = require("streamifier");

// Upload image to Cloudinary
const uploadToCloudinary = (fileBuffer) => {
    return new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
            {
                folder: "online-home-appliances/products",
                resource_type: "image"
            },
            (error, result) => {
                if (error) {
                    reject(error);
                } else {
                    resolve(result);
                }
            }
        );

        streamifier.createReadStream(fileBuffer).pipe(stream);
    });
};

// Upload multiple product images
const uploadProductImages = async (req, res) => {
    try {
        if (!req.files || req.files.length === 0) {
            return res.status(400).json({
                message: "Please select at least one image"
            });
        }

        const uploadedImages = await Promise.all(
            req.files.map(async (file) => {
                const result = await uploadToCloudinary(file.buffer);

                return {
                    url: result.secure_url,
                    publicId: result.public_id
                };
            })
        );

        return res.status(200).json({
            message: "Images uploaded successfully",
            images: uploadedImages
        });

    } catch (error) {
        console.error("Image Upload Error:", error);

        return res.status(500).json({
            message: "Failed to upload images"
        });
    }
};

// Delete product image from Cloudinary
const deleteProductImage = async (req, res) => {
    try {
        const { publicId } = req.body;

        if (!publicId) {
            return res.status(400).json({
                message: "Cloudinary public ID is required"
            });
        }

        const result = await cloudinary.uploader.destroy(publicId);

        if (result.result !== "ok") {
            return res.status(404).json({
                message: "Image not found or already deleted"
            });
        }

        return res.status(200).json({
            message: "Image deleted successfully"
        });

    } catch (error) {
        console.error("Image Delete Error:", error);

        return res.status(500).json({
            message: "Failed to delete image"
        });
    }
};

module.exports = {
    uploadProductImages,
    deleteProductImage
};