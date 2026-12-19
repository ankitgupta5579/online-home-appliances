
const mongoose = require("mongoose");

const Coupon = require("../models/Coupon");
const Cart = require("../models/Cart");
const CouponRedemption = require("../models/couponRedemption");

const {
  validateCouponForUser,
} = require("../services/couponService");

const COUPON_CODE_REGEX = /^[A-Z0-9_-]{3,20}$/;

// Treat date-only strings (YYYY-MM-DD) as end-of-day UTC so today's expiry stays valid.
const parseExpiryDate = (value) => {
  if (value instanceof Date) return value;
  const raw = String(value || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    return new Date(`${raw}T23:59:59.999Z`);
  }
  return new Date(raw);
};

const isValidDate = (value) => {
  const date = parseExpiryDate(value);
  return !Number.isNaN(date.getTime());
};

const validateCouponFields = (data, isUpdate = false) => {
  const errors = [];

  if (data.code !== undefined) {
    const normalizedCode = String(data.code).trim().toUpperCase();
    if (!COUPON_CODE_REGEX.test(normalizedCode)) {
      errors.push(
        "Coupon code must be 3 to 20 characters using only letters, numbers, hyphens, or underscores."
      );
    }
  }

  if (!isUpdate || data.discountType !== undefined) {
    if (
      data.discountType !== undefined &&
      !["flat", "percent"].includes(data.discountType)
    ) {
      errors.push("Invalid discount type.");
    }
  }

  if (data.value !== undefined) {
    const value = Number(data.value);

    if (!Number.isFinite(value) || value <= 0) {
      errors.push("Discount value must be greater than zero.");
    }

    if (
      data.discountType === "percent" &&
      value > 100
    ) {
      errors.push("Percentage discount cannot exceed 100.");
    }
  }

  if (data.minOrderAmount !== undefined) {
    const amount = Number(data.minOrderAmount);

    if (!Number.isFinite(amount) || amount < 0) {
      errors.push("Minimum order amount cannot be negative.");
    }
  }

  if (
    data.discountType !== "flat" &&
    data.maxDiscount !== undefined &&
    data.maxDiscount !== null &&
    data.maxDiscount !== ""
  ) {
    const maxDiscount = Number(data.maxDiscount);

    if (!Number.isFinite(maxDiscount) || maxDiscount <= 0) {
      errors.push("Maximum discount must be greater than zero.");
    }
  }

  if (data.usageLimit !== undefined && data.usageLimit !== null && data.usageLimit !== "") {
    const usageLimit = Number(data.usageLimit);

    if (!Number.isInteger(usageLimit) || usageLimit <= 0) {
      errors.push("Usage limit must be a positive whole number.");
    }
  }

  if (data.perUserLimit !== undefined) {
    const perUserLimit = Number(data.perUserLimit);

    if (!Number.isInteger(perUserLimit) || perUserLimit <= 0) {
      errors.push("Per-user limit must be a positive whole number.");
    }
  }

  if (data.expiresAt !== undefined) {
    if (!isValidDate(data.expiresAt)) {
      errors.push("Please provide a valid expiry date.");
    } else if (!isUpdate && parseExpiryDate(data.expiresAt) <= new Date()) {
      errors.push("Expiry date must be today or in the future.");
    }
  }

  return errors;
};

// CUSTOMER: VALIDATE COUPON AGAINST DATABASE CART
const validateCoupon = async (req, res) => {
  try {
    const code = String(req.body?.code || "").trim().toUpperCase();

    if (!code) {
      return res.status(400).json({
        message: "Please enter a coupon code.",
      });
    }

    const cart = await Cart.findOne({
      user: req.user._id,
    }).populate("items.product");

    if (!cart || !cart.items || cart.items.length === 0) {
      return res.status(400).json({
        message: "Your cart is empty.",
      });
    }

    let subtotal = 0;

    for (const item of cart.items) {
      const product = item.product;

      if (!product || !product.isActive) {
        return res.status(400).json({
          message: "A product in your cart is unavailable.",
        });
      }

      if (product.stockQuantity < item.quantity) {
        return res.status(409).json({
          message: `${product.name} does not have enough stock.`,
        });
      }

      subtotal += Number(product.price) * Number(item.quantity);
    }

    const result = await validateCouponForUser({
      code,
      userId: req.user._id,
      subtotal,
    });

    return res.status(200).json({
      message: "Coupon applied successfully",
      coupon: {
        _id: result.coupon._id,
        code: result.coupon.code,
        description: result.coupon.description,
        discountType: result.coupon.discountType,
        value: result.coupon.value,
        maxDiscount: result.coupon.maxDiscount,
      },
      subtotal,
      discount: result.discount,
    });
  } catch (error) {
    console.error("Validate Coupon Error:", error);

    return res.status(error.statusCode || 500).json({
      message: error.statusCode
        ? error.message
        : "Coupon validation failed.",
    });
  }
};

const formatAvailableCoupon = (coupon, cartSubtotal, alreadyUsed = false) => {
  const minOrderAmount = Number(coupon.minOrderAmount || 0);
  const amountNeeded = Math.max(0, minOrderAmount - cartSubtotal);
  const isEligible = !alreadyUsed && cartSubtotal > 0 && cartSubtotal >= minOrderAmount;

  let estimatedSavings =
    coupon.discountType === "percent"
      ? (cartSubtotal * Number(coupon.value || 0)) / 100
      : Number(coupon.value || 0);
  if (
    coupon.discountType === "percent" &&
    coupon.maxDiscount !== null &&
    coupon.maxDiscount !== undefined
  ) {
    estimatedSavings = Math.min(estimatedSavings, Number(coupon.maxDiscount));
  }
  if (cartSubtotal > 0) {
    estimatedSavings = Math.min(Math.round(estimatedSavings * 100) / 100, cartSubtotal);
  }

  return {
    _id: coupon._id,
    code: coupon.code,
    description: coupon.description,
    discountType: coupon.discountType,
    value: coupon.value,
    minOrderAmount,
    maxDiscount: coupon.maxDiscount ?? null,
    expiresAt: coupon.expiresAt,
    isEligible,
    alreadyUsed,
    amountNeeded,
    estimatedSavings: Math.round(estimatedSavings * 100) / 100,
  };
};

// CUSTOMER: LIST ACTIVE ELIGIBLE COUPONS FOR CART / CHECKOUT SUGGESTIONS
const getAvailableCoupons = async (req, res) => {
  try {
    const now = new Date();
    const couponQuery = Coupon.find({
      isActive: true,
      expiresAt: { $gt: now },
    })
      .select(
        "code description discountType value minOrderAmount maxDiscount expiresAt usageLimit usageCount perUserLimit"
      )
      .sort({ value: -1, createdAt: -1 });
    const candidates =
      couponQuery && typeof couponQuery.lean === "function"
        ? await couponQuery.lean()
        : await couponQuery;

    const activeCandidates = (Array.isArray(candidates) ? candidates : []).filter(
      (coupon) =>
        coupon.usageLimit === null ||
        coupon.usageLimit === undefined ||
        Number(coupon.usageCount || 0) < Number(coupon.usageLimit)
    );

    const candidateIds = activeCandidates.map((coupon) => coupon._id).filter(Boolean);
    const redemptionCounts = new Map();

    if (candidateIds.length > 0 && req.user?._id) {
      const redemptionQuery = CouponRedemption.find({
        coupon: { $in: candidateIds },
        user: req.user._id,
        status: "REDEEMED",
      }).select("coupon");
      const redemptions =
        redemptionQuery && typeof redemptionQuery.lean === "function"
          ? await redemptionQuery.lean()
          : await redemptionQuery;

      for (const row of Array.isArray(redemptions) ? redemptions : []) {
        const key = String(row.coupon);
        redemptionCounts.set(key, (redemptionCounts.get(key) || 0) + 1);
      }
    }

    let cartSubtotal = 0;
    if (req.user?._id) {
      const cartQuery = Cart.findOne({ user: req.user._id }).populate(
        "items.product",
        "price isActive"
      );
      const cart =
        cartQuery && typeof cartQuery.lean === "function"
          ? await cartQuery.lean()
          : await cartQuery;

      for (const item of cart?.items || []) {
        if (item?.product?.isActive) {
          cartSubtotal += Number(item.product.price || 0) * Number(item.quantity || 0);
        }
      }
    }

    const suggestions = [];
    const usedCoupons = [];

    for (const coupon of activeCandidates) {
      const usedByUser = redemptionCounts.get(String(coupon._id)) || 0;
      const limitReached = usedByUser >= Number(coupon.perUserLimit || 1);

      if (limitReached) {
        usedCoupons.push(formatAvailableCoupon(coupon, cartSubtotal, true));
      } else {
        suggestions.push(formatAvailableCoupon(coupon, cartSubtotal, false));
      }
    }

    return res.status(200).json({
      totalCoupons: suggestions.length,
      coupons: suggestions,
      usedCoupons,
    });
  } catch (error) {
    console.error("Get Available Coupons Error:", error);

    return res.status(500).json({
      message: "Failed to fetch available coupons.",
    });
  }
};

// ADMIN: GET ALL COUPONS
const getCoupons = async (req, res) => {
  try {
    const coupons = await Coupon.find().sort({ createdAt: -1 });

    return res.status(200).json({
      totalCoupons: coupons.length,
      coupons,
    });
  } catch (error) {
    console.error("Get Coupons Error:", error);

    return res.status(500).json({
      message: "Failed to fetch coupons.",
    });
  }
};

// ADMIN: CREATE COUPON
const createCoupon = async (req, res) => {
  try {
    const {
      code,
      description,
      discountType,
      value,
      minOrderAmount,
      maxDiscount,
      expiresAt,
      usageLimit,
      perUserLimit,
      isActive,
    } = req.body || {};

    if (!code || !description || !discountType || value === undefined || value === null || value === "" || !expiresAt) {
      return res.status(400).json({
        message: "Please provide all required coupon fields.",
      });
    }

    const validationErrors = validateCouponFields(req.body);

    if (validationErrors.length > 0) {
      return res.status(400).json({
        message: validationErrors[0],
        errors: validationErrors,
      });
    }

    const normalizedDiscountType = discountType;

    const coupon = await Coupon.create({
      code: String(code).trim().toUpperCase(),
      description: String(description).trim(),
      discountType: normalizedDiscountType,
      value: Number(value),
      minOrderAmount: Number(minOrderAmount || 0),
      maxDiscount:
        normalizedDiscountType === "flat" ||
        maxDiscount === "" ||
        maxDiscount == null
          ? null
          : Number(maxDiscount),
      expiresAt: parseExpiryDate(expiresAt),
      usageLimit:
        usageLimit === "" || usageLimit == null
          ? null
          : Number(usageLimit),
      perUserLimit: Number(perUserLimit || 1),
      isActive: isActive !== false,
    });

    return res.status(201).json({
      message: "Coupon created successfully.",
      coupon,
    });
  } catch (error) {
    console.error("Create Coupon Error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        message: "A coupon with this code already exists.",
      });
    }

    if (error.name === "ValidationError") {
      return res.status(400).json({
        message: "Invalid coupon details.",
      });
    }

    return res.status(500).json({
      message: "Could not create coupon.",
    });
  }
};

// ADMIN: UPDATE COUPON
const updateCoupon = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        message: "Invalid coupon ID.",
      });
    }

    const allowedFields = [
      "code",
      "description",
      "discountType",
      "value",
      "minOrderAmount",
      "maxDiscount",
      "expiresAt",
      "usageLimit",
      "perUserLimit",
      "isActive",
    ];

    const body = req.body && typeof req.body === "object" ? req.body : {};
    const updates = {};

    for (const field of allowedFields) {
      if (Object.prototype.hasOwnProperty.call(body, field)) {
        updates[field] = body[field];
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        message: "No valid fields provided for update.",
      });
    }

    if (updates.code !== undefined) {
      updates.code = String(updates.code).trim().toUpperCase();

      if (!updates.code) {
        return res.status(400).json({
          message: "Coupon code cannot be empty.",
        });
      }
    }

    if (updates.description !== undefined) {
      updates.description = String(updates.description).trim();

      if (!updates.description) {
        return res.status(400).json({
          message: "Coupon description cannot be empty.",
        });
      }
    }

    const currentCoupon = await Coupon.findById(id);

    if (!currentCoupon) {
      return res.status(404).json({
        message: "Coupon not found.",
      });
    }

    const validationData = {
      ...(updates.code !== undefined ? { code: updates.code } : {}),
      discountType:
        updates.discountType ?? currentCoupon.discountType,
      value: updates.value ?? currentCoupon.value,
      minOrderAmount:
        updates.minOrderAmount ?? currentCoupon.minOrderAmount,
      maxDiscount:
        updates.maxDiscount !== undefined
          ? updates.maxDiscount
          : currentCoupon.maxDiscount,
      usageLimit:
        updates.usageLimit !== undefined
          ? updates.usageLimit
          : currentCoupon.usageLimit,
      perUserLimit:
        updates.perUserLimit ?? currentCoupon.perUserLimit,
      expiresAt: updates.expiresAt ?? currentCoupon.expiresAt,
    };

    const nextExpiresTime =
      updates.expiresAt !== undefined
        ? parseExpiryDate(updates.expiresAt)?.getTime() ?? NaN
        : currentCoupon.expiresAt?.getTime();
    const currentExpiresTime = currentCoupon.expiresAt?.getTime();
    const expiryChanged =
      updates.expiresAt !== undefined && nextExpiresTime !== currentExpiresTime;
    const isActivating =
      updates.isActive === true ||
      (updates.isActive === undefined && Boolean(currentCoupon.isActive));

    const shouldRequireFutureExpiry =
      expiryChanged || (updates.isActive === true && isActivating);

    const validationErrors = validateCouponFields(
      validationData,
      !shouldRequireFutureExpiry
    );

    if (validationErrors.length > 0) {
      return res.status(400).json({
        message: validationErrors[0],
        errors: validationErrors,
      });
    }

    if (updates.value !== undefined) {
      updates.value = Number(updates.value);
    }

    if (updates.minOrderAmount !== undefined) {
      updates.minOrderAmount = Number(updates.minOrderAmount);
    }

    const effectiveDiscountType =
      updates.discountType ?? currentCoupon.discountType;

    if (effectiveDiscountType === "flat") {
      updates.maxDiscount = null;
    } else if (updates.maxDiscount !== undefined) {
      updates.maxDiscount =
        updates.maxDiscount === "" || updates.maxDiscount == null
          ? null
          : Number(updates.maxDiscount);
    }

    if (updates.usageLimit !== undefined) {
      updates.usageLimit =
        updates.usageLimit === "" || updates.usageLimit == null
          ? null
          : Number(updates.usageLimit);
    }

    if (updates.perUserLimit !== undefined) {
      updates.perUserLimit = Number(updates.perUserLimit);
    }

    if (updates.expiresAt !== undefined) {
      updates.expiresAt = parseExpiryDate(updates.expiresAt);
    }

    const updatedCoupon = await Coupon.findByIdAndUpdate(
      id,
      { $set: updates },
      {
        new: true,
        runValidators: true,
      }
    );

    return res.status(200).json({
      message: "Coupon updated successfully.",
      coupon: updatedCoupon,
    });
  } catch (error) {
    console.error("Update Coupon Error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        message: "Coupon code already exists.",
      });
    }

    if (error.name === "ValidationError") {
      return res.status(400).json({
        message: "Invalid coupon details.",
      });
    }

    return res.status(500).json({
      message: "Could not update coupon.",
    });
  }
};

// ADMIN: DELETE COUPON
const deleteCoupon = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        message: "Invalid coupon ID.",
      });
    }

    const coupon = await Coupon.findById(id);

    if (!coupon) {
      return res.status(404).json({
        message: "Coupon not found.",
      });
    }

    const activeRedemptions = await CouponRedemption.countDocuments({
      coupon: coupon._id,
      status: { $in: ["RESERVED", "REDEEMED"] },
    });

    if (activeRedemptions > 0) {
      return res.status(409).json({
        message:
          "This coupon has active or redeemed orders. Deactivate it instead.",
      });
    }

    await coupon.deleteOne();

    return res.status(200).json({
      message: "Coupon deleted successfully.",
    });
  } catch (error) {
    console.error("Delete Coupon Error:", error);

    return res.status(500).json({
      message: "Failed to delete coupon.",
    });
  }
};

module.exports = {
  validateCoupon,
  getAvailableCoupons,
  getCoupons,
  createCoupon,
  updateCoupon,
  deleteCoupon,
};
