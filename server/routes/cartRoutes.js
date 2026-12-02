const express = require("express");
const router = express.Router();

const {
  getCart,
  addToCart,
  updateCartItem,
  removeCartItem,
  clearCart,
} = require("../controllers/cartController");

const { protect } = require("../middleware/authMiddleware");

// All cart routes require authentication
router.use(protect);

// Get logged-in customer's cart
router.get("/", getCart);

// Add product to cart
router.post("/", addToCart);

// Update product quantity
router.put("/:productId", updateCartItem);

// Remove one product from cart
router.delete("/:productId", removeCartItem);

// Clear entire cart
router.delete("/", clearCart);

module.exports = router;
