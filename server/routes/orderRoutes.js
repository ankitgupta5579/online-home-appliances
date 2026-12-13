
const express = require("express");
const router = express.Router();

const {
  createOrder,
  getOrderPreview,
  getMyOrders,
  getOrderById,
  getAdminOrderById,
  downloadOrderInvoice,
  cancelOrder,
  getAllOrders,
  getAdminAnalytics,
  updateOrderStatus,
  markCodOrderAsPaid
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
  "/admin/analytics",
  authorizeRoles("admin"),
  getAdminAnalytics
);

router.get(
  "/admin/all",
  authorizeRoles("admin"),
  getAllOrders
);

router.get(
  "/admin/:orderId",
  authorizeRoles("admin"),
  getAdminOrderById
);

router.patch(
  "/admin/:orderId/status",
  authorizeRoles("admin"),
  updateOrderStatus
);

// Admin: Mark COD order payment as paid
router.patch(
  "/admin/:orderId/mark-paid",
  authorizeRoles("admin"),
  markCodOrderAsPaid
);

// Customer order routes
// Keep dynamic order route after specific routes
router.get("/:orderId/invoice", downloadOrderInvoice);
router.get("/:orderId", getOrderById);
router.patch("/:orderId/cancel", cancelOrder);

module.exports = router;
