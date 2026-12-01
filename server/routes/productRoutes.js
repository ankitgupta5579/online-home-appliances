
const express = require("express");
const router = express.Router();

const {
    createProduct,
    getAllProducts,
    getProductById,
    updateProduct,
    deleteProduct
} = require("../controllers/productController");

const {
    protect,
    authorizeRoles
} = require("../middleware/authMiddleware");

// Public routes
router.get("/", getAllProducts);
router.get("/:id", getProductById);

// Admin-only routes
router.post(
    "/",
    protect,
    authorizeRoles("admin"),
    createProduct
);

router.put(
    "/:id",
    protect,
    authorizeRoles("admin"),
    updateProduct
);

router.delete(
    "/:id",
    protect,
    authorizeRoles("admin"),
    deleteProduct
);

module.exports = router;
