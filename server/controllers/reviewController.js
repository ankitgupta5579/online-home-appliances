const mongoose = require("mongoose");

const Review = require("../models/Review");
const Product = require("../models/Product");
const Order = require("../models/Order");
const { clearStoreCache } = require("../utils/storeCache");

const recalculateProductRating = async (productId) => {
    const ratingStats = await Review.aggregate([
        {
            $match: {
                product: new mongoose.Types.ObjectId(productId),
                status: "approved",
            },
        },
        {
            $group: {
                _id: "$product",
                averageRating: { $avg: "$rating" },
                totalReviews: { $sum: 1 },
            },
        },
    ]);

    const stats = ratingStats[0];
    const rating = stats ? Number(stats.averageRating.toFixed(1)) : 0;
    const numReviews = stats ? stats.totalReviews : 0;

    await Product.findByIdAndUpdate(productId, {
        rating,
        numReviews,
    });
    clearStoreCache();

    return { rating, numReviews };
};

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

        const reviews = await Review.find({
            product: productId,
            status: "approved",
            })
            .populate("user", "name")
            .sort({ createdAt: -1 })
            .lean();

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
        const { rating, title, comment } = req.body || {};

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

        // Validate title & comment types/lengths
        if (title !== undefined && title !== null && typeof title !== "string") {
            return res.status(400).json({
                message: "Review title must be text",
            });
        }
        if (typeof title === "string" && title.trim().length > 100) {
            return res.status(400).json({
                message: "Review title cannot exceed 100 characters",
            });
        }

        if (typeof comment !== "string" || !comment.trim()) {
            return res.status(400).json({
                message: "Review comment is required",
            });
        }
        if (comment.trim().length > 1000) {
            return res.status(400).json({
                message: "Review comment cannot exceed 1000 characters",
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
            status: "pending"
        });

        // ======================================
        // RECALCULATE APPROVED PRODUCT RATING
        // ======================================

        const { rating: avgRating, numReviews } =
            await recalculateProductRating(productId);

        await review.populate("user", "name");

        return res.status(201).json({
            message: "Review submitted successfully for moderation",
            review,
            rating: avgRating,
            numReviews,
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
// ADMIN: GET ALL REVIEWS
// ==========================================
const getAllReviews = async (req, res) => {
  try {
    const reviews = await Review.find()
      .populate("user", "name email")
      .populate("product", "name")
      .sort({ createdAt: -1 })
      .lean();

    const formattedReviews = reviews.map((review) => ({
      ...review,
      userName: review.user?.name || "Unknown customer",
      userEmail: review.user?.email || "",
      productName: review.product?.name || "Deleted product",
    }));

    return res.status(200).json({
      message: "Reviews fetched successfully",
      reviews: formattedReviews,
    });
  } catch (error) {
    console.error("Get all reviews error:", error);

    return res.status(500).json({
      message: "Failed to fetch reviews",
    });
  }
};

// ==========================================
// ADMIN: UPDATE REVIEW STATUS
// ==========================================
const updateReviewStatus = async (req, res) => {
  try {
    const { reviewId } = req.params;
    const { status } = req.body || {};

    if (!mongoose.Types.ObjectId.isValid(reviewId)) {
      return res.status(400).json({
        message: "Invalid review ID",
      });
    }

    const allowedStatuses = ["pending", "approved", "hidden"];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        message: "Invalid review status",
      });
    }

    const review = await Review.findByIdAndUpdate(
      reviewId,
      { status },
      { new: true, runValidators: true }
    )
      .populate("user", "name email")
      .populate("product", "name");

    if (!review) {
      return res.status(404).json({
        message: "Review not found",
      });
    }

    if (review.product?._id) {
      await recalculateProductRating(review.product._id);
    }

    return res.status(200).json({
      message: `Review ${status} successfully`,
      review: {
        ...review.toObject(),
        userName: review.user?.name || "Unknown customer",
        userEmail: review.user?.email || "",
        productName: review.product?.name || "Deleted product",
      },
    });
  } catch (error) {
    console.error("Update review status error:", error);

    return res.status(500).json({
      message: "Failed to update review status",
    });
  }
};

// ==========================================
// ADMIN: DELETE REVIEW
// ==========================================
const deleteReview = async (req, res) => {
  try {
    const { reviewId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(reviewId)) {
      return res.status(400).json({
        message: "Invalid review ID",
      });
    }

    const review = await Review.findByIdAndDelete(reviewId);

    if (!review) {
      return res.status(404).json({
        message: "Review not found",
      });
    }

    if (review.product) {
      await recalculateProductRating(review.product);
    }

    return res.status(200).json({
      message: "Review deleted successfully",
    });
  } catch (error) {
    console.error("Delete review error:", error);

    return res.status(500).json({
      message: "Failed to delete review",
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
  getAllReviews,
  updateReviewStatus,
  deleteReview,
};
