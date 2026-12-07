const express = require("express");
const router = express.Router();

const {
  getProductReviews,
  checkReviewEligibility,
  createReview,
  getAllReviews,
  updateReviewStatus,
  deleteReview,
} = require("../controllers/reviewController");

const {
  protect,
  authorizeRoles,
} = require("../middleware/authMiddleware");

// Admin routes
router.get(
  "/admin/all",
  protect,
  authorizeRoles("admin"),
  getAllReviews
);

router.patch(
  "/admin/:reviewId/status",
  protect,
  authorizeRoles("admin"),
  updateReviewStatus
);

router.delete(
  "/admin/:reviewId",
  protect,
  authorizeRoles("admin"),
  deleteReview
);

// Customer-facing routes
router.get("/product/:productId", getProductReviews);

router.get(
  "/product/:productId/eligibility",
  protect,
  checkReviewEligibility
);

router.post(
  "/product/:productId",
  protect,
  createReview
);

module.exports = router;
