const mongoose = require("mongoose");
const User = require("../models/User");
const Order = require("../models/Order");

const getUserProfile = async (req, res) => {
  try {
    return res.status(200).json({
      message: "User profile fetched successfully",
      user: req.user
    });
  } catch (error) {
    console.error("Profile Error:", error);

    return res.status(500).json({
      message: "Server error while fetching profile"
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
                      { $eq: ["$paymentStatus", "PAID"] },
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
  getAllCustomers,
  getCustomerDetails,
  toggleCustomerStatus
};
