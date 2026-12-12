const express = require("express");
const router = express.Router();

const upload = require("../middleware/uploadMiddleware");

const {
  uploadProductImages,
  bulkUploadImages,
  deleteProductImage,
} = require("../controllers/uploadController");

const {
  protect,
  authorizeRoles,
} = require("../middleware/authMiddleware");

router.post(
  "/products",
  protect,
  authorizeRoles("admin"),
  upload.array("images", 5),
  uploadProductImages
);

router.post(
  "/bulk",
  protect,
  authorizeRoles("admin"),
  upload.array("images", 20),
  bulkUploadImages
);

router.delete(
  "/products",
  protect,
  authorizeRoles("admin"),
  deleteProductImage
);

module.exports = router;
