const mongoose = require("mongoose");
const Address = require("../models/Address");
const { INDIAN_PHONE_REGEX, normalizeIndianPhone } = require("../utils/phone");

// Helper: Validate address fields
const validateAddress = (data) => {
  const requiredFields = [
    "fullName",
    "phone",
    "addressLine",
    "city",
    "state",
    "postalCode",
  ];

  for (const field of requiredFields) {
    if (
      typeof data[field] !== "string" ||
      !data[field].trim()
    ) {
      return `${field} is required`;
    }
  }

  const normalizedPhone = normalizeIndianPhone(data.phone);
  if (!INDIAN_PHONE_REGEX.test(normalizedPhone)) {
    return "Enter a valid 10-digit Indian mobile number";
  }

  if (!/^[0-9]{6}$/.test(data.postalCode.trim())) {
    return "Enter a valid 6-digit Indian PIN code";
  }

  if (
    data.addressType &&
    !["home", "work", "other"].includes(data.addressType)
  ) {
    return "Invalid address type";
  }

  return null;
};

// GET: Get all addresses of logged-in customer
const getAddresses = async (req, res) => {
  try {
    const addresses = await Address.find({
      user: req.user._id,
    }).sort({ isDefault: -1, createdAt: -1 });

    return res.status(200).json({
      message: "Addresses fetched successfully",
      totalAddresses: addresses.length,
      addresses,
    });
  } catch (error) {
    console.error("Get addresses error:", error);

    return res.status(500).json({
      message: "Failed to fetch addresses",
    });
  }
};

// POST: Add a new address
const addAddress = async (req, res) => {
  try {
    const payload = req.body || {};
    const validationError = validateAddress(payload);

    if (validationError) {
      return res.status(400).json({
        message: validationError,
      });
    }

    const {
      fullName,
      phone,
      addressLine,
      landmark,
      city,
      state,
      postalCode,
      country,
      addressType,
      isDefault,
    } = payload;

    const addressCount = await Address.countDocuments({
      user: req.user._id,
    });

    if (addressCount >= 10) {
      return res.status(400).json({
        message: "You can save a maximum of 10 addresses",
      });
    }

    const shouldBeDefault =
      isDefault === true || addressCount === 0;

    if (shouldBeDefault) {
      await Address.updateMany(
        { user: req.user._id },
        { $set: { isDefault: false } }
      );
    }

    const address = await Address.create({
      user: req.user._id,
      fullName,
      phone: normalizeIndianPhone(phone),
      addressLine,
      landmark,
      city,
      state,
      postalCode,
      country,
      addressType,
      isDefault: shouldBeDefault,
    });

    return res.status(201).json({
      message: "Address added successfully",
      address,
    });
  } catch (error) {
    console.error("Add address error:", error);

    return res.status(500).json({
      message: "Failed to add address",
    });
  }
};

// PUT: Update an existing address
const updateAddress = async (req, res) => {
  try {
    const { addressId } = req.params;

    if (!mongoose.isValidObjectId(addressId)) {
      return res.status(400).json({
        message: "Invalid address ID",
      });
    }

    const address = await Address.findOne({
      _id: addressId,
      user: req.user._id,
    });

    if (!address) {
      return res.status(404).json({
        message: "Address not found",
      });
    }

    const body = req.body && typeof req.body === "object" ? req.body : {};
    const allowedFields = [
      "fullName",
      "phone",
      "addressLine",
      "landmark",
      "city",
      "state",
      "postalCode",
      "country",
      "addressType",
    ];

    const updatedData = {};

    for (const field of allowedFields) {
      if (body[field] !== undefined) {
        updatedData[field] =
          field === "phone" ? normalizeIndianPhone(body[field]) : body[field];
      }
    }

    const validationError = validateAddress({
      ...address.toObject(),
      ...updatedData,
    });

    if (validationError) {
      return res.status(400).json({
        message: validationError,
      });
    }

    Object.assign(address, updatedData);

    if (body.isDefault === true) {
      await Address.updateMany(
        { user: req.user._id, _id: { $ne: address._id } },
        { $set: { isDefault: false } }
      );
      address.isDefault = true;
    }

    await address.save();

    return res.status(200).json({
      message: "Address updated successfully",
      address,
    });
  } catch (error) {
    console.error("Update address error:", error);

    return res.status(500).json({
      message: "Failed to update address",
    });
  }
};

// PATCH: Set an address as default
const setDefaultAddress = async (req, res) => {
  try {
    const { addressId } = req.params;

    if (!mongoose.isValidObjectId(addressId)) {
      return res.status(400).json({
        message: "Invalid address ID",
      });
    }

    const address = await Address.findOne({
      _id: addressId,
      user: req.user._id,
    });

    if (!address) {
      return res.status(404).json({
        message: "Address not found",
      });
    }

    await Address.updateMany(
      { user: req.user._id },
      { $set: { isDefault: false } }
    );

    address.isDefault = true;
    await address.save();

    return res.status(200).json({
      message: "Default address updated successfully",
      address,
    });
  } catch (error) {
    console.error("Set default address error:", error);

    return res.status(500).json({
      message: "Failed to set default address",
    });
  }
};

// DELETE: Delete an address
const deleteAddress = async (req, res) => {
  try {
    const { addressId } = req.params;

    if (!mongoose.isValidObjectId(addressId)) {
      return res.status(400).json({
        message: "Invalid address ID",
      });
    }

    const address = await Address.findOne({
      _id: addressId,
      user: req.user._id,
    });

    if (!address) {
      return res.status(404).json({
        message: "Address not found",
      });
    }

    await Address.deleteOne({
      _id: addressId,
      user: req.user._id,
    });

    // If the deleted address was default, select another one
    if (address.isDefault) {
      const nextAddress = await Address.findOne({
        user: req.user._id,
      }).sort({ createdAt: -1 });

      if (nextAddress) {
        nextAddress.isDefault = true;
        await nextAddress.save();
      }
    }

    return res.status(200).json({
      message: "Address deleted successfully",
    });
  } catch (error) {
    console.error("Delete address error:", error);

    return res.status(500).json({
      message: "Failed to delete address",
    });
  }
};

module.exports = {
  getAddresses,
  addAddress,
  updateAddress,
  setDefaultAddress,
  deleteAddress,
};
