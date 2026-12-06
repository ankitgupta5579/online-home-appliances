const express = require("express");

const router = express.Router();

const {
    getProductReviews,
    checkReviewEligibility,
    createReview,
} = require("../controllers/reviewController");

const { protect } = require("../middleware/authMiddleware");

// Public route: Get product reviews
router.get(
    "/product/:productId",
    getProductReviews
);

// Protected route: Check review eligibility
router.get(
    "/product/:productId/eligibility",
    protect,
    checkReviewEligibility
);

// Protected route: Submit a product review
router.post(
    "/product/:productId",
    protect,
    createReview
);

module.exports = router;
