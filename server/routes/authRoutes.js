const express = require("express");
const router = express.Router();

const {
    registerUser,
    loginUser,
    googleLogin,
    logoutUser,
    getCsrfToken,
    forgotPassword,
    validateResetToken,
    resetPassword
} = require("../controllers/authController");
const { createRateLimiter } = require("../middleware/rateLimitMiddleware");

const authLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 30,
    message: "Too many authentication attempts. Please try again in a few minutes."
});

const resetLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: "Too many password reset attempts. Please try again later."
});

router.get("/csrf-token", getCsrfToken);
router.post("/register", authLimiter, registerUser);
router.post("/login", authLimiter, loginUser);
router.post("/google", authLimiter, googleLogin);
router.post("/logout", logoutUser);

router.post("/forgot-password", resetLimiter, forgotPassword);
router.get("/reset-password/:token", resetLimiter, validateResetToken);
router.post("/reset-password", resetLimiter, resetPassword);
router.post("/reset-password/:token", resetLimiter, resetPassword);

module.exports = router;
