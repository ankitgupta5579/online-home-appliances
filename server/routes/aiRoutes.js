const express = require("express");
const router = express.Router();

const {
  createRateLimiter,
} = require("../middleware/rateLimitMiddleware");

const {
  chatWithAI,
} = require("../controllers/aiController");

// Limit AI requests to protect Gemini API quota
const aiRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: "Too many AI requests. Please try again later.",
});

// Customer AI chatbot endpoint
router.post("/chat", aiRateLimiter, chatWithAI);

module.exports = router;
