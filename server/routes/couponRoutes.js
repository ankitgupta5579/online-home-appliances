
const express = require("express");
const router = express.Router();

const {
  protect,
  optionalProtect,
  authorizeRoles,
} = require("../middleware/authMiddleware");
const { createRateLimiter } = require("../middleware/rateLimitMiddleware");

const {
  validateCoupon,
  getAvailableCoupons,
  getCoupons,
  createCoupon,
  updateCoupon,
  deleteCoupon
} = require("../controllers/couponController");

const couponValidateLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000,
  max: 30,
  message: "Too many coupon attempts. Please wait a moment and try again."
});

router.get("/available", optionalProtect, getAvailableCoupons);

router.use(protect);

router.post("/validate", couponValidateLimiter, validateCoupon);

router.get("/", authorizeRoles("admin"), getCoupons);
router.post("/", authorizeRoles("admin"), createCoupon);
router.put("/:id", authorizeRoles("admin"), updateCoupon);
router.delete("/:id", authorizeRoles("admin"), deleteCoupon);

module.exports = router;
