const express = require("express");
const router = express.Router();

const {
  subscribeNewsletter,
  verifyUnsubscribeToken,
  unsubscribeNewsletter,
  getNewsletterSubscribers,
} = require("../controllers/newsletterController");
const { protect, authorizeRoles } = require("../middleware/authMiddleware");
const { createRateLimiter } = require("../middleware/rateLimitMiddleware");

const newsletterLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: "Too many newsletter requests. Please try again later.",
});

router.post("/subscribe", newsletterLimiter, subscribeNewsletter);
router.get("/unsubscribe/verify", newsletterLimiter, verifyUnsubscribeToken);
router.get("/unsubscribe/:token", newsletterLimiter, verifyUnsubscribeToken);
router.post("/unsubscribe", newsletterLimiter, unsubscribeNewsletter);
router.post("/unsubscribe/:token", newsletterLimiter, unsubscribeNewsletter);
router.get("/subscribers", protect, authorizeRoles("admin"), getNewsletterSubscribers);

module.exports = router;
