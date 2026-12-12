
const express = require("express");
const router = express.Router();

const {
    createProduct,
    getAllProducts,
    getFeaturedProducts,
    getProductById,
    updateProduct,
    deleteProduct
} = require("../controllers/productController");

const {
    protect,
    optionalProtect,
    authorizeRoles
} = require("../middleware/authMiddleware");

// ========================================
// PUBLIC ROUTES
// ========================================

// Get all active products (admins may include inactive)
router.get("/", optionalProtect, getAllProducts);

// Get featured products
// Keep this route BEFORE /:id
router.get("/featured", getFeaturedProducts);

// Get a single product by ID
router.get("/:id", optionalProtect, getProductById);


// ========================================
// ADMIN-ONLY ROUTES
// ========================================

// Create product
router.post(
    "/",
    protect,
    authorizeRoles("admin"),
    createProduct
);

// Update product
router.put(
    "/:id",
    protect,
    authorizeRoles("admin"),
    updateProduct
);

// Deactivate product
router.delete(
    "/:id",
    protect,
    authorizeRoles("admin"),
    deleteProduct
);

module.exports = router;
