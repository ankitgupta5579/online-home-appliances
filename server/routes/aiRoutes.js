const express = require("express");
const router = express.Router();

const { protect, authorizeRoles } = require("../middleware/authMiddleware");
const {
  createRateLimiter,
} = require("../middleware/rateLimitMiddleware");

const {
  chatWithAI,
  summarizeAnalytics,
} = require("../controllers/aiController");

// Limit AI requests to protect Gemini API quota
const aiRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: "Too many AI requests. Please try again later.",
});

const adminAiRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: "Too many AI summary requests. Please try again later.",
});

// Customer AI chatbot endpoint
router.post("/chat", aiRateLimiter, chatWithAI);

// Admin-only AI analytics summary endpoint
router.post(
  "/admin/analytics-summary",
  protect,
  authorizeRoles("admin"),
  adminAiRateLimiter,
  summarizeAnalytics
);

module.exports = router;
