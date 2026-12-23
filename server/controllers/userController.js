const mongoose = require("mongoose");
const User = require("../models/User");
const { INDIAN_PHONE_REGEX, normalizeIndianPhone } = require("../utils/phone");
const Order = require("../models/Order");
const { ensureCsrfCookie } = require("../middleware/csrfMiddleware");

const getUserProfile = async (req, res) => {
  try {
    const csrfToken = ensureCsrfCookie(req, res);
    return res.status(200).json({
      message: "User profile fetched successfully",
      csrfToken,
      user: req.user
    });
  } catch (error) {
    console.error("Profile Error:", error);

    return res.status(500).json({
      message: "Server error while fetching profile"
    });
  }
};

// Update logged-in user's own profile (name & phone only)
const updateUserProfile = async (req, res) => {
  try {
    const { name, phone } = req.body || {};

    if (typeof name !== "string" || name.trim().length < 2) {
      return res.status(400).json({
        message: "Full name must be at least 2 characters"
      });
    }

    let normalizedPhone = req.user.phone || "";
    if (phone !== undefined) {
      const rawPhone = String(phone || "").trim();
      const cleanedPhone = rawPhone ? normalizeIndianPhone(rawPhone) : "";
      if (rawPhone && !INDIAN_PHONE_REGEX.test(cleanedPhone)) {
        return res.status(400).json({
          message: "Enter a valid 10-digit Indian mobile number"
        });
      }
      normalizedPhone = cleanedPhone;
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      {
        $set: {
          name: name.trim(),
          phone: normalizedPhone
        }
      },
      { new: true, runValidators: true }
    ).select("-password -__v");

    if (!updatedUser) {
      return res.status(404).json({
        message: "User not found"
      });
    }

    return res.status(200).json({
      message: "Profile updated successfully",
      user: updatedUser
    });
  } catch (error) {
    console.error("Update Profile Error:", error);

    return res.status(500).json({
      message: "Server error while updating profile"
    });
  }
};

// Get all customers with actual order statistics

const getAllCustomers = async (req, res) => {
  try {
    const customers = await User.aggregate([
      { $match: { role: "customer" } },
      {
        $lookup: {
          from: Order.collection.name,
          let: { customerId: "$_id" },
          pipeline: [
            {
              $match: {
                $expr: { $eq: ["$user", "$$customerId"] }
              }
            },
            { $sort: { createdAt: -1 } },
            {
              $group: {
                _id: "$user",
                ordersCount: { $sum: 1 },
                totalSpent: {
                  $sum: {
                    $cond: [
                      {
                        $and: [
                          { $eq: ["$paymentStatus", "PAID"] },
                          { $ne: ["$orderStatus", "CANCELLED"] }
                        ]
                      },
                      "$totalAmount",
                      0
                    ]
                  }
                },
                city: { $first: "$shippingAddress.city" }
              }
            }
          ],
          as: "orderStats"
        }
      },
      {
        $addFields: {
          orderStats: { $arrayElemAt: ["$orderStats", 0] },
          isActive: { $ifNull: ["$isActive", true] }
        }
      },
      {
        $addFields: {
          ordersCount: {
            $ifNull: ["$orderStats.ordersCount", 0]
          },
          totalSpent: {
            $ifNull: ["$orderStats.totalSpent", 0]
          },
          city: {
            $ifNull: ["$orderStats.city", ""]
          }
        }
      },
      {
        $project: {
          password: 0,
          resetPasswordToken: 0,
          resetPasswordExpires: 0,
          __v: 0,
          orderStats: 0
        }
      },
      { $sort: { createdAt: -1 } }
    ]);

    return res.status(200).json(customers);
  } catch (error) {
    console.error("Get Customers Error:", error);

    return res.status(500).json({
      message: "Server error while fetching customers"
    });
  }
};


// Get one customer's details and order history
const getCustomerDetails = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        message: "Invalid customer ID"
      });
    }

    const customer = await User.findOne({
      _id: id,
      role: "customer"
    })
      .select("-password -__v")
      .lean();

    if (!customer) {
      return res.status(404).json({
        message: "Customer not found"
      });
    }

    const orders = await Order.find({ user: id })
      .select(
        "orderNumber totalAmount paymentMethod paymentStatus orderStatus createdAt"
      )
      .sort({ createdAt: -1 })
      .lean();

    const latestOrder = await Order.findOne({ user: id })
      .sort({ createdAt: -1 })
      .select("shippingAddress.city")
      .lean();

    return res.status(200).json({
      customer: {
        ...customer,
        isActive: customer.isActive ?? true,
        city: latestOrder?.shippingAddress?.city || "",
        joinedAt: customer.createdAt
      },
      orders
    });
  } catch (error) {
    console.error("Get Customer Details Error:", error);

    return res.status(500).json({
      message: "Server error while fetching customer details"
    });
  }
};

// Toggle customer active/suspended status
const toggleCustomerStatus = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        message: "Invalid customer ID"
      });
    }

    const customer = await User.findOne({
      _id: id,
      role: "customer"
    });

    if (!customer) {
      return res.status(404).json({
        message: "Customer not found"
      });
    }

    // Existing customers without isActive are considered active
    customer.isActive = !(customer.isActive ?? true);

    await customer.save();

    const updatedCustomer = await User.findById(customer._id)
      .select("-password -__v")
      .lean();

    return res.status(200).json({
      message: `Customer ${updatedCustomer.isActive ? "activated" : "suspended"} successfully`,
      customer: {
        ...updatedCustomer,
        isActive: updatedCustomer.isActive ?? true
      }
    });
  } catch (error) {
    console.error("Toggle Customer Status Error:", error);

    return res.status(500).json({
      message: "Server error while updating customer status"
    });
  }
};

module.exports = {
  getUserProfile,
  updateUserProfile,
  getAllCustomers,
  getCustomerDetails,
  toggleCustomerStatus
};
