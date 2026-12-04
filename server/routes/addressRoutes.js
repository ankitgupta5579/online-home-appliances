const express = require("express");
const router = express.Router();

const {
  getAddresses,
  addAddress,
  updateAddress,
  setDefaultAddress,
  deleteAddress,
} = require("../controllers/addressController");

const { protect } = require("../middleware/authMiddleware");

// All address routes require authentication
router.use(protect);

// Get all saved addresses
router.get("/", getAddresses);

// Add a new address
router.post("/", addAddress);

// Update an existing address
router.put("/:addressId", updateAddress);

// Set default address
router.patch("/:addressId/default", setDefaultAddress);

// Delete an address
router.delete("/:addressId", deleteAddress);

module.exports = router;
