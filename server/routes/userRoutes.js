const express = require("express");
const router = express.Router();

const {
  protect,
  authorizeRoles
} = require("../middleware/authMiddleware");

const {
  getUserProfile,
  updateUserProfile,
  getAllCustomers,
  getCustomerDetails,
  toggleCustomerStatus
} = require("../controllers/userController");

// Logged-in user profile
router.get("/profile", protect, getUserProfile);
router.put("/profile", protect, updateUserProfile);

// Admin-only customer management
router.get(
  "/customers",
  protect,
  authorizeRoles("admin"),
  getAllCustomers
);

router.get(
  "/customers/:id",
  protect,
  authorizeRoles("admin"),
  getCustomerDetails
);

router.patch(
  "/customers/:id/status",
  protect,
  authorizeRoles("admin"),
  toggleCustomerStatus
);

// Admin test route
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
