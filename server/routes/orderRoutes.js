const express = require("express");
const router = express.Router();

const {
  createOrder,
  getOrderPreview,
  getMyOrders,
  getOrderById,
  cancelOrder,
  getAllOrders,
  updateOrderStatus
} = require("../controllers/orderController");

const {
  protect,
  authorizeRoles
} = require("../middleware/authMiddleware");

// All order routes require authentication
router.use(protect);

// Customer routes
router.post("/preview", getOrderPreview);
router.post("/", createOrder);
router.get("/my-orders", getMyOrders);

// Admin routes
router.get(
  "/admin/all",
  authorizeRoles("admin"),
  getAllOrders
);

router.patch(
  "/admin/:orderId/status",
  authorizeRoles("admin"),
  updateOrderStatus
);

// Keep dynamic order route after specific routes
router.get("/:orderId", getOrderById);
router.patch("/:orderId/cancel", cancelOrder);

module.exports = router;
