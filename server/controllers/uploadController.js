const mongoose = require("mongoose");
const Product = require("../models/Product");
const Category = require("../models/Category");
const cloudinaryService = require("../services/cloudinaryService");
const { clearStoreCache } = require("../utils/storeCache");
const {
  resolveUploadFolder,
  formatSafeCloudinaryError,
  uploadBufferToCloudinary,
  verifyCloudinaryUrl,
  validateCloudinaryPublicId,
} = cloudinaryService;

const resolveCategoryContext = async ({ categoryId, categorySlug }) => {
  if (categoryId && mongoose.isValidObjectId(categoryId)) {
    const category = await Category.findById(categoryId).select("name slug image");
    if (category) return category;
  }

  if (typeof categorySlug === "string" && categorySlug.trim()) {
    const category = await Category.findOne({
      slug: categorySlug.trim().toLowerCase(),
    }).select("name slug image");
    if (category) return category;
  }

  return null;
};

// Upload multiple product images (preserving existing single/multi upload API)
const uploadProductImages = async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        message: "Please select at least one image",
      });
    }

    const category = await resolveCategoryContext({
      categoryId: req.body?.categoryId,
      categorySlug: req.body?.categorySlug,
    });

    const hasExplicitFolder =
      Boolean(category?.slug) ||
      Boolean(req.body?.categorySlug) ||
      Boolean(req.body?.folder);

    const folder = hasExplicitFolder
      ? resolveUploadFolder({
          targetType: req.body?.targetType === "categories" ? "categories" : "products",
          categorySlug: category?.slug || req.body?.categorySlug || "",
          folder: req.body?.folder || "",
        })
      : "online-home-appliances/products";

    const settled = await Promise.allSettled(
      req.files.map(async (file) => {
        const result = await uploadBufferToCloudinary(file.buffer, { folder });
        const verification = await verifyCloudinaryUrl(result.secure_url);

        if (!verification.ok) {
          await cloudinaryService.destroyFromCloudinary(result.public_id).catch(() => {});
          throw new Error(verification.error || "Uploaded image verification failed");
        }

        return {
          url: result.secure_url,
          publicId: result.public_id,
          originalName: file.originalname,
        };
      })
    );

    const uploadedImages = [];
    const failed = [];

    settled.forEach((outcome, index) => {
      if (outcome.status === "fulfilled") {
        uploadedImages.push(outcome.value);
      } else {
        const safeErr = formatSafeCloudinaryError(outcome.reason);
        console.error("Single/Batch Image Upload Error:", safeErr);
        failed.push({
          originalName: req.files[index]?.originalname || `image-${index + 1}`,
          error: safeErr.message,
          http_code: safeErr.http_code,
          details: safeErr.details,
        });
      }
    });

    if (uploadedImages.length === 0) {
      return res.status(failed[0]?.http_code === 403 ? 403 : 502).json({
        message: failed[0]?.error || "Failed to upload images",
        failed,
      });
    }

    return res.status(200).json({
      message:
        failed.length > 0
          ? `${uploadedImages.length} image(s) uploaded, ${failed.length} failed`
          : "Images uploaded successfully",
      images: uploadedImages,
      failed,
    });
  } catch (error) {
    console.error("Image Upload Error:", error);

    return res.status(500).json({
      message: "Failed to upload images",
    });
  }
};

// Admin bulk upload with category folder routing & verified MongoDB product/category assignment
const bulkUploadImages = async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        message: "Please select at least one image to upload",
      });
    }

    const targetType =
      req.body?.targetType === "categories" ? "categories" : "products";
    const mode = req.body?.mode === "replace" ? "replace" : "append";
    const sharedProductId =
      typeof req.body?.productId === "string" ? req.body.productId.trim() : "";

    let perFileProductIds = [];
    if (typeof req.body?.productIds === "string" && req.body.productIds.trim()) {
      try {
        const parsed = JSON.parse(req.body.productIds);
        if (Array.isArray(parsed)) {
          perFileProductIds = parsed.map((id) => String(id || "").trim());
        }
      } catch {
        return res.status(400).json({
          message: "Invalid productIds mapping payload",
        });
      }
    }

    let perFileAltTexts = [];
    if (typeof req.body?.altTexts === "string" && req.body.altTexts.trim()) {
      try {
        const parsed = JSON.parse(req.body.altTexts);
        if (Array.isArray(parsed)) {
          perFileAltTexts = parsed.map((t) => String(t || "").trim());
        }
      } catch {
        perFileAltTexts = [];
      }
    }

    const category = await resolveCategoryContext({
      categoryId: req.body?.categoryId,
      categorySlug: req.body?.categorySlug,
    });

    if (req.body?.categoryId && !category) {
      return res.status(404).json({
        message: "Selected category was not found",
      });
    }

    const folder = resolveUploadFolder({
      targetType,
      categorySlug: category?.slug || req.body?.categorySlug || "",
      folder: req.body?.folder || "",
    });

    // Validate mapped product IDs upfront so missing products are reported accurately
    const requestedProductIds = new Set();
    if (sharedProductId) requestedProductIds.add(sharedProductId);
    perFileProductIds.forEach((id) => {
      if (id) requestedProductIds.add(id);
    });

    const validObjectIds = [...requestedProductIds].filter((id) =>
      mongoose.isValidObjectId(id)
    );
    const productDocs = validObjectIds.length
      ? await Product.find({ _id: { $in: validObjectIds } }).populate(
          "category",
          "slug"
        )
      : [];
    const productMap = new Map(productDocs.map((p) => [String(p._id), p]));

    const fileResults = await Promise.all(
      req.files.map(async (file, index) => {
        const mappedProductId = perFileProductIds[index] || sharedProductId || "";
        const mappedProduct = mappedProductId
          ? productMap.get(mappedProductId)
          : null;
        const altText =
          perFileAltTexts[index] ||
          (typeof req.body?.altText === "string" ? req.body.altText.trim() : "");

        if (targetType === "products" && mappedProductId) {
          if (!mongoose.isValidObjectId(mappedProductId) || !mappedProduct) {
            return {
              originalName: file.originalname,
              status: "failed",
              folder,
              productId: mappedProductId,
              productName: "",
              error: "Mapped product was not found in MongoDB",
            };
          }
        }

        const fileFolder =
          targetType === "products" && mappedProduct?.slug
            ? resolveUploadFolder({
                targetType: "products",
                categorySlug:
                  mappedProduct.category?.slug ||
                  category?.slug ||
                  req.body?.categorySlug ||
                  "",
                productSlug: mappedProduct.slug,
              })
            : folder;

        try {
          const uploadRes = await uploadBufferToCloudinary(file.buffer, {
            folder: fileFolder,
          });
          const verification = await verifyCloudinaryUrl(uploadRes.secure_url);

          if (!verification.ok) {
            await cloudinaryService.destroyFromCloudinary(uploadRes.public_id).catch(() => {});
            return {
              originalName: file.originalname,
              status: "failed",
              folder: fileFolder,
              productId: mappedProductId || null,
              productName: mappedProduct?.name || "",
              error: verification.error || "Uploaded URL failed verification",
            };
          }

          return {
            originalName: file.originalname,
            status: "uploaded",
            url: uploadRes.secure_url,
            publicId: uploadRes.public_id,
            width: uploadRes.width || null,
            height: uploadRes.height || null,
            folder: fileFolder,
            productId: mappedProductId || null,
            productName: mappedProduct?.name || "",
            altText,
          };
        } catch (uploadError) {
          const safeErr = formatSafeCloudinaryError(uploadError);
          console.error(
            `Bulk Upload Error (${file.originalname}):`,
            safeErr
          );
          return {
            originalName: file.originalname,
            status: "failed",
            folder,
            productId: mappedProductId || null,
            productName: mappedProductId
              ? productMap.get(mappedProductId)?.name || ""
              : "",
            http_code: safeErr.http_code,
            error: safeErr.message,
            details: safeErr.details,
          };
        }
      })
    );

    const verifiedUploads = fileResults.filter((r) => r.status === "uploaded");

    // Persist verified images to MongoDB products or category without overwriting unless verified
    const updatedProducts = [];
    let updatedCategory = null;

    if (targetType === "categories" && category && verifiedUploads.length > 0) {
      const primary = verifiedUploads[0];
      category.image = {
        url: primary.url,
        publicId: primary.publicId,
      };
      await category.save();
      updatedCategory = {
        _id: category._id,
        name: category.name,
        slug: category.slug,
        image: category.image,
      };
    }

    if (targetType === "products" && verifiedUploads.length > 0) {
      const byProductId = new Map();
      verifiedUploads.forEach((item) => {
        if (!item.productId) return;
        const list = byProductId.get(item.productId) || [];
        list.push({
          url: item.url,
          publicId: item.publicId,
          altText: item.altText || productMap.get(item.productId)?.name || "",
        });
        byProductId.set(item.productId, list);
      });

      for (const [prodId, newImages] of byProductId.entries()) {
        const productDoc = productMap.get(prodId);
        if (!productDoc) continue;

        productDoc.images =
          mode === "replace"
            ? newImages
            : [...(Array.isArray(productDoc.images) ? productDoc.images : []), ...newImages];

        await productDoc.save();
        updatedProducts.push({
          _id: productDoc._id,
          name: productDoc.name,
          imageCount: productDoc.images.length,
        });
      }
    }

    if (updatedCategory || updatedProducts.length > 0) {
      clearStoreCache();
    }

    const failedCount = fileResults.length - verifiedUploads.length;
    const allClientFailures =
      verifiedUploads.length === 0 &&
      fileResults.every(
        (item) => item.error === "Mapped product was not found in MongoDB"
      );
    const statusCode =
      verifiedUploads.length > 0 ? 200 : allClientFailures ? 404 : 502;

    return res.status(statusCode).json({
      message:
        verifiedUploads.length === 0
          ? fileResults[0]?.error || "All uploads failed"
          : failedCount > 0
            ? `Uploaded ${verifiedUploads.length} of ${fileResults.length} images (${failedCount} failed)`
            : `Successfully uploaded and verified ${verifiedUploads.length} image(s)`,
      folder,
      mode,
      targetType,
      summary: {
        total: fileResults.length,
        uploaded: verifiedUploads.length,
        failed: failedCount,
      },
      results: fileResults,
      updatedProducts,
      updatedCategory,
    });
  } catch (error) {
    console.error("Bulk Image Upload Error:", error);

    return res.status(500).json({
      message: "Failed to process bulk image upload",
    });
  }
};

// Delete product or category image from Cloudinary safely
const deleteProductImage = async (req, res) => {
  try {
    const rawPublicId = req.body?.publicId;
    const validation = validateCloudinaryPublicId(rawPublicId);

    if (!validation.ok) {
      return res.status(400).json({
        message: validation.message,
      });
    }

    const publicId = validation.publicId;

    const [productRef, categoryRef] = await Promise.all([
      Product.findOne({ "images.publicId": publicId })
        .select("_id")
        .lean(),
      Category.findOne({ "image.publicId": publicId })
        .select("_id")
        .lean(),
    ]);

    if (productRef || categoryRef) {
      return res.status(409).json({
        message:
          "Cannot delete image while it is still referenced by a product or category",
      });
    }

    const result = await cloudinaryService.destroyFromCloudinary(publicId);

    if (result?.result !== "ok") {
      return res.status(404).json({
        message: "Image not found or already deleted",
      });
    }

    return res.status(200).json({
      message: "Image deleted successfully",
    });
  } catch (error) {
    const safeError = formatSafeCloudinaryError(error);
    console.error("Image Delete Error:", safeError);

    return res.status(500).json({
      message: "Failed to delete image",
    });
  }
};

module.exports = {
  uploadProductImages,
  bulkUploadImages,
  deleteProductImage,
};
