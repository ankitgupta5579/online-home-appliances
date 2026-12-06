const mongoose = require("mongoose");

const reviewSchema = new mongoose.Schema(
    {
        product: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Product",
            required: true,
        },

        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        rating: {
            type: Number,
            required: [true, "Rating is required"],
            min: 1,
            max: 5,
        },

        title: {
            type: String,
            trim: true,
            maxlength: 100,
        },

        comment: {
            type: String,
            required: [true, "Review comment is required"],
            trim: true,
            maxlength: 1000,
        },
    },
    {
        timestamps: true,
    }
);

// One review per customer per product
reviewSchema.index(
    { product: 1, user: 1 },
    { unique: true }
);

const Review = mongoose.model("Review", reviewSchema);

module.exports = Review;
