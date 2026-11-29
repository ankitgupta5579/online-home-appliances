const express = require("express");
const router = express.Router();
const {
    protect,
    authorizeRoles
} = require("../middleware/authMiddleware");

const { getUserProfile } = require("../controllers/userController");

// Protected profile route
router.get("/profile", protect, getUserProfile);

router.get(
    "/admin-test",
    protect,
    authorizeRoles("admin"),
    (req, res) => {
        res.status(200).json({
            message: "Welcome to the Admin Area",
            user: req.user.name,
            role: req.user.role
        });
    }
);

module.exports = router;