const mongoose = require("mongoose");

const Review = require("../models/Review");
const Product = require("../models/Product");
const Order = require("../models/Order");

// ==========================================
// GET ALL REVIEWS FOR A PRODUCT
// ==========================================
const getProductReviews = async (req, res) => {
    try {
        const { productId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(productId)) {
            return res.status(400).json({
                message: "Invalid product ID",
            });
        }

        const reviews = await Review.find({ product: productId })
            .populate("user", "name")
            .sort({ createdAt: -1 });

        const totalReviews = reviews.length;

        const averageRating =
            totalReviews > 0
                ? reviews.reduce(
                    (sum, review) => sum + review.rating,
                    0
                ) / totalReviews
                : 0;

        return res.status(200).json({
            message: "Reviews fetched successfully",
            totalReviews,
            averageRating: Number(averageRating.toFixed(1)),
            reviews,
        });
    } catch (error) {
        console.error("Get product reviews error:", error);

        return res.status(500).json({
            message: "Failed to fetch reviews",
        });
    }
};

// ==========================================
// CHECK REVIEW ELIGIBILITY
// ==========================================
const checkReviewEligibility = async (req, res) => {
    try {
        const { productId } = req.params;
        const userId = req.user._id;

        // Validate product ID
        if (!mongoose.Types.ObjectId.isValid(productId)) {
            return res.status(400).json({
                message: "Invalid product ID",
            });
        }

        // Check whether product exists
        const product = await Product.findOne({
            _id: productId,
            isActive: true,
        }).select("_id");

        if (!product) {
            return res.status(404).json({
                canReview: false,
                message: "Product not found",
            });
        }

        // Check whether customer already reviewed this product
        const existingReview = await Review.findOne({
            product: productId,
            user: userId,
        }).select("_id");

        if (existingReview) {
            return res.status(200).json({
                canReview: false,
                reason: "ALREADY_REVIEWED",
                message: "You have already reviewed this product.",
            });
        }

        // Find an eligible delivered order
        const deliveredOrder = await Order.findOne({
            user: userId,
            orderStatus: "DELIVERED",
            "items.product": new mongoose.Types.ObjectId(productId),

            // COD can qualify after delivery.
            // Razorpay must also have successful payment.
            $or: [
                {
                    paymentMethod: "COD",
                },
                {
                    paymentMethod: "RAZORPAY",
                    paymentStatus: "PAID",
                },
            ],
        }).select("_id");

        if (!deliveredOrder) {
            return res.status(200).json({
                canReview: false,
                reason: "NOT_ELIGIBLE",
                message:
                    "You can review this product only after it has been delivered and payment is confirmed.",
            });
        }

        return res.status(200).json({
            canReview: true,
            reason: "ELIGIBLE",
            message: "You are eligible to review this product.",
        });
    } catch (error) {
        console.error("Check review eligibility error:", error);

        return res.status(500).json({
            canReview: false,
            message: "Could not check review eligibility.",
        });
    }
};

// ==========================================
// CREATE A PRODUCT REVIEW
// VERIFIED PURCHASE REQUIRED
// ==========================================
const createReview = async (req, res) => {
    try {
        const { productId } = req.params;
        const { rating, title, comment } = req.body;

        // Validate product ID
        if (!mongoose.Types.ObjectId.isValid(productId)) {
            return res.status(400).json({
                message: "Invalid product ID",
            });
        }

        // Validate rating
        if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
            return res.status(400).json({
                message: "Rating must be a whole number between 1 and 5",
            });
        }

        // Validate comment
        if (!comment || !comment.trim()) {
            return res.status(400).json({
                message: "Review comment is required",
            });
        }

        // Check product availability
        const product = await Product.findOne({
            _id: productId,
            isActive: true,
        });

        if (!product) {
            return res.status(404).json({
                message: "Product not found",
            });
        }

        const userId = req.user._id;

        // ======================================
        // VERIFIED PURCHASE VALIDATION
        // ======================================

        const deliveredOrder = await Order.findOne({
            user: userId,
            orderStatus: "DELIVERED",
            "items.product": new mongoose.Types.ObjectId(productId),

            $or: [
                {
                    paymentMethod: "COD",
                },
                {
                    paymentMethod: "RAZORPAY",
                    paymentStatus: "PAID",
                },
            ],
        }).select("_id");

        if (!deliveredOrder) {
            return res.status(403).json({
                message:
                    "You can review this product only after it has been delivered and payment is confirmed.",
            });
        }

        // ======================================
        // CREATE REVIEW
        // ======================================

        const review = await Review.create({
            product: productId,
            user: userId,
            rating,
            title: title?.trim() || "",
            comment: comment.trim(),
        });

        // ======================================
        // RECALCULATE PRODUCT RATING
        // ======================================

        const ratingStats = await Review.aggregate([
            {
                $match: {
                    product: new mongoose.Types.ObjectId(productId),
                },
            },
            {
                $group: {
                    _id: "$product",
                    averageRating: {
                        $avg: "$rating",
                    },
                    totalReviews: {
                        $sum: 1,
                    },
                },
            },
        ]);

        const stats = ratingStats[0];

        await Product.findByIdAndUpdate(productId, {
            rating: Number(stats.averageRating.toFixed(1)),
            numReviews: stats.totalReviews,
        });

        await review.populate("user", "name");

        return res.status(201).json({
            message: "Review submitted successfully",
            review,
            rating: Number(stats.averageRating.toFixed(1)),
            numReviews: stats.totalReviews,
        });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                message: "You have already reviewed this product",
            });
        }

        console.error("Create review error:", error);

        return res.status(500).json({
            message: "Failed to submit review",
        });
    }
};

// ==========================================
// EXPORT CONTROLLER FUNCTIONS
// ==========================================
module.exports = {
    getProductReviews,
    checkReviewEligibility,
    createReview,
};
