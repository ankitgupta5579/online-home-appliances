
const Coupon = require("../models/Coupon");
const CouponRedemption = require("../models/couponRedemption");

const createError = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

// Validate a coupon without reserving its usage.
const validateCouponForUser = async ({
  code,
  userId,
  subtotal,
  session
}) => {
  const normalizedCode = String(code || "").trim().toUpperCase();

  if (!normalizedCode) {
    throw createError("Coupon code is required");
  }

  const couponQuery = Coupon.findOne({
    code: normalizedCode
  });

  if (session) couponQuery.session(session);

  const coupon = await couponQuery;

  if (!coupon || !coupon.isActive) {
    throw createError("Invalid or inactive coupon");
  }

  if (coupon.expiresAt <= new Date()) {
    throw createError("This coupon has expired");
  }

  if (subtotal < coupon.minOrderAmount) {
    throw createError(
      `Minimum order amount is ₹${coupon.minOrderAmount}`
    );
  }

  if (
    coupon.usageLimit !== null &&
    coupon.usageCount >= coupon.usageLimit
  ) {
    throw createError("Coupon usage limit reached");
  }

  // Only completed redemptions count as previous uses here.
  // RESERVED records are checked when creating an order.
  const redemptionQuery = CouponRedemption.countDocuments({
    coupon: coupon._id,
    user: userId,
    status: "REDEEMED"
  });

  if (session) redemptionQuery.session(session);

  const userUsageCount = await redemptionQuery;

  if (userUsageCount >= coupon.perUserLimit) {
    throw createError(
      "You have already used this coupon the maximum number of times"
    );
  }

  let discount =
    coupon.discountType === "percent"
      ? (subtotal * coupon.value) / 100
      : coupon.value;

  if (
    coupon.discountType === "percent" &&
    coupon.maxDiscount !== null
  ) {
    discount = Math.min(discount, coupon.maxDiscount);
  }

  discount = Math.min(
    Math.round(discount * 100) / 100,
    subtotal
  );

  return { coupon, discount };
};

// Reserve coupon usage when an order is created.
const reserveCouponForOrder = async ({
  coupon,
  userId,
  order,
  discount,
  paymentMethod,
  session
}) => {
  // Check existing active/completed usage for this customer.
  const userUsageQuery = CouponRedemption.countDocuments({
    coupon: coupon._id,
    user: userId,
    status: { $in: ["RESERVED", "REDEEMED"] }
  });

  if (session) userUsageQuery.session(session);

  const userUsageCount = await userUsageQuery;

  if (userUsageCount >= coupon.perUserLimit) {
    throw createError(
      "You have already used or reserved this coupon the maximum number of times"
    );
  }

  // Atomically enforce the global usage limit.
  const usageFilter = {
    _id: coupon._id,
    isActive: true,
    expiresAt: { $gt: new Date() }
  };

  if (coupon.usageLimit !== null) {
    usageFilter.usageCount = {
      $lt: coupon.usageLimit
    };
  }

  const usageUpdate = await Coupon.updateOne(
    usageFilter,
    {
      $inc: { usageCount: 1 }
    },
    { session }
  );

  if (usageUpdate.modifiedCount !== 1) {
    throw createError("Coupon usage limit reached");
  }

  await CouponRedemption.create(
    [
      {
        coupon: coupon._id,
        user: userId,
        order: order._id,
        discountAmount: discount,
        status:
          paymentMethod === "COD" ? "REDEEMED" : "RESERVED",
        redeemedAt:
          paymentMethod === "COD" ? new Date() : null
      }
    ],
    { session }
  );
};

// Confirm Razorpay coupon reservation after successful payment.
const confirmCouponRedemption = async (orderId, session) => {
  const redemption = await CouponRedemption.findOneAndUpdate(
    {
      order: orderId,
      status: "RESERVED"
    },
    {
      $set: {
        status: "REDEEMED",
        redeemedAt: new Date()
      }
    },
    {
      new: true,
      session
    }
  );

  return redemption;
};

// Release a reservation or redemption exactly once.
const releaseCouponForOrder = async (orderId, session) => {
  const redemption = await CouponRedemption.findOneAndUpdate(
    {
      order: orderId,
      status: { $in: ["RESERVED", "REDEEMED"] }
    },
    {
      $set: {
        status: "RELEASED",
        releasedAt: new Date()
      }
    },
    {
      new: true,
      session
    }
  );

  if (!redemption) return false;

  const couponExists = await Coupon.exists({
    _id: redemption.coupon,
  }).session(session);

  if (!couponExists) {
    return true;
  }

  const update = await Coupon.updateOne(
    {
      _id: redemption.coupon,
      usageCount: { $gt: 0 }
    },
    {
      $inc: { usageCount: -1 }
    },
    { session }
  );

  if (update.modifiedCount !== 1) {
    throw new Error("Could not release coupon usage count");
  }

  return true;
};

module.exports = {
  validateCouponForUser,
  reserveCouponForOrder,
  confirmCouponRedemption,
  releaseCouponForOrder
};
