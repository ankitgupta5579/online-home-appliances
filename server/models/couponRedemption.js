
const mongoose = require("mongoose");

const couponRedemptionSchema = new mongoose.Schema(
  {
    coupon: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Coupon",
      required: true
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Order",
      required: true,
      unique: true
    },
    status: {
      type: String,
      enum: ["RESERVED", "REDEEMED", "RELEASED"],
      default: "RESERVED"
    },
    discountAmount: {
      type: Number,
      required: true,
      min: 0
    },
    redeemedAt: {
      type: Date,
      default: null
    },
    releasedAt: {
      type: Date,
      default: null
    }
  },
  { timestamps: true }
);

couponRedemptionSchema.index({ coupon: 1, user: 1, status: 1 });

module.exports = mongoose.model(
  "CouponRedemption",
  couponRedemptionSchema
);
