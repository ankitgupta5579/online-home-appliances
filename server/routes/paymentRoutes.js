const express = require("express");
const router = express.Router();

const {
  createPaymentOrder,
  verifyPayment
} = require("../controllers/paymentController");

const { protect } = require("../middleware/authMiddleware");
const { createRateLimiter } = require("../middleware/rateLimitMiddleware");

const paymentLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  max: 40,
  message: "Too many payment requests. Please wait a moment and try again."
});

router.use(protect);

router.post("/create-order", paymentLimiter, createPaymentOrder);
router.post("/verify", paymentLimiter, verifyPayment);

module.exports = router;