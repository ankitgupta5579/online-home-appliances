const mongoose = require("mongoose");
const crypto = require("crypto");

const Order = require("../models/Order");
const Cart = require("../models/Cart");
const Product = require("../models/Product");
const Address = require("../models/Address");

// Generate a unique-looking order number
const generateOrderNumber = () => {
  return `ORD-${Date.now()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
};

// CREATE ORDER
const createOrder = async (req, res) => {
  try {
    const { addressId, paymentMethod } = req.body;

    if (!addressId || !mongoose.Types.ObjectId.isValid(addressId)) {
      return res.status(400).json({
        message: "Please provide a valid address ID"
      });
    }

    if (!["COD", "RAZORPAY"].includes(paymentMethod)) {
      return res.status(400).json({
        message: "Payment method must be COD or RAZORPAY"
      });
    }

    // Find address belonging to the logged-in customer
    const address = await Address.findOne({
      _id: addressId,
      user: req.user._id
    });

    if (!address) {
      return res.status(404).json({
        message: "Delivery address not found"
      });
    }

    // Get customer's cart
    const cart = await Cart.findOne({
      user: req.user._id
    }).populate("items.product");

    if (!cart || cart.items.length === 0) {
      return res.status(400).json({
        message: "Your cart is empty"
      });
    }

    let subtotal = 0;
    const orderItems = [];

    // Validate products and calculate prices on the server
    for (const cartItem of cart.items) {
      const product = cartItem.product;

      if (!product || !product.isActive) {
        return res.status(400).json({
          message: "One or more products are no longer available"
        });
      }

      if (product.stockQuantity < cartItem.quantity) {
        return res.status(400).json({
          message: `${product.name} does not have enough stock`
        });
      }

      const lineTotal = product.price * cartItem.quantity;
      subtotal += lineTotal;

      orderItems.push({
        product: product._id,
        name: product.name,
        brand: product.brand,
        image: product.images?.[0]?.url || "",
        quantity: cartItem.quantity,
        price: product.price,
        lineTotal
      });
    }

    // Example shipping rule: free delivery above ₹1,000
    const shippingFee = subtotal >= 1000 ? 0 : 50;
    const discount = 0;
    const totalAmount = subtotal + shippingFee - discount;

    // Save address as a snapshot
    const shippingAddress = {
      fullName: address.fullName,
      phone: address.phone,
      addressLine: address.addressLine,
      landmark: address.landmark,
      city: address.city,
      state: address.state,
      postalCode: address.postalCode,
      country: address.country
    };

    const order = await Order.create({
      orderNumber: generateOrderNumber(),
      user: req.user._id,
      items: orderItems,
      shippingAddress,
      subtotal,
      shippingFee,
      discount,
      totalAmount,
      paymentMethod,
      paymentStatus: "PENDING",
      orderStatus: paymentMethod === "COD" ? "CONFIRMED" : "PENDING"
    });

    // COD orders can clear the cart immediately.
  // Razorpay orders keep the cart until payment succeeds.
  if (paymentMethod === "COD") {
  cart.items = [];
  await cart.save();
  }

    return res.status(201).json({
      message: "Order created successfully",
      order
    });
  } catch (error) {
    console.error("Create Order Error:", error);

    return res.status(500).json({
      message: "Failed to create order"
    });
  }
};

// GET LOGGED-IN CUSTOMER'S ORDERS
const getMyOrders = async (req, res) => {
  try {
    const orders = await Order.find({
      user: req.user._id
    }).sort({ createdAt: -1 });

    return res.status(200).json({
      totalOrders: orders.length,
      orders
    });
  } catch (error) {
    console.error("Get My Orders Error:", error);

    return res.status(500).json({
      message: "Failed to fetch orders"
    });
  }
};

// GET SINGLE ORDER
const getOrderById = async (req, res) => {
  try {
    const { orderId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(orderId)) {
      return res.status(400).json({
        message: "Invalid order ID"
      });
    }

    // Customers can only access their own orders
    const order = await Order.findOne({
      _id: orderId,
      user: req.user._id
    });

    if (!order) {
      return res.status(404).json({
        message: "Order not found"
      });
    }

    return res.status(200).json({ order });
  } catch (error) {
    console.error("Get Order Error:", error);

    return res.status(500).json({
      message: "Failed to fetch order"
    });
  }
};

// CANCEL ORDER
const cancelOrder = async (req, res) => {
  try {
    const { orderId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(orderId)) {
      return res.status(400).json({
        message: "Invalid order ID"
      });
    }

    const order = await Order.findOne({
      _id: orderId,
      user: req.user._id
    });

    if (!order) {
      return res.status(404).json({
        message: "Order not found"
      });
    }

    if (!["PENDING", "CONFIRMED"].includes(order.orderStatus)) {
      return res.status(400).json({
        message: "This order can no longer be cancelled"
      });
    }

    if (order.paymentStatus === "PAID") {
      return res.status(400).json({
        message: "Paid orders require a refund process before cancellation"
      });
    }

    order.orderStatus = "CANCELLED";
    await order.save();

    return res.status(200).json({
      message: "Order cancelled successfully",
      order
    });
  } catch (error) {
    console.error("Cancel Order Error:", error);

    return res.status(500).json({
      message: "Failed to cancel order"
    });
  }
};

// ADMIN: GET ALL ORDERS
const getAllOrders = async (req, res) => {
  try {
    const orders = await Order.find()
      .populate("user", "name email")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      totalOrders: orders.length,
      orders
    });
  } catch (error) {
    console.error("Get All Orders Error:", error);

    return res.status(500).json({
      message: "Failed to fetch all orders"
    });
  }
};

// ADMIN: UPDATE ORDER STATUS
const updateOrderStatus = async (req, res) => {
  try {
    const { orderId } = req.params;
    const { orderStatus } = req.body;

    const allowedStatuses = [
      "CONFIRMED",
      "PROCESSING",
      "SHIPPED",
      "DELIVERED",
      "CANCELLED"
    ];

    if (!mongoose.Types.ObjectId.isValid(orderId)) {
      return res.status(400).json({
        message: "Invalid order ID"
      });
    }

    if (!allowedStatuses.includes(orderStatus)) {
      return res.status(400).json({
        message: "Invalid order status"
      });
    }

    const order = await Order.findById(orderId);

    if (!order) {
      return res.status(404).json({
        message: "Order not found"
      });
    }

    if (order.orderStatus === "CANCELLED") {
      return res.status(400).json({
        message: "A cancelled order cannot be updated"
      });
    }

    if (
      orderStatus === "CANCELLED" &&
      order.paymentStatus === "PAID"
    ) {
      return res.status(400).json({
        message: "Paid orders require a refund process before cancellation"
      });
    }

    order.orderStatus = orderStatus;
    await order.save();

    return res.status(200).json({
      message: "Order status updated successfully",
      order
    });
  } catch (error) {
    console.error("Update Order Status Error:", error);

    return res.status(500).json({
      message: "Failed to update order status"
    });
  }
};

module.exports = {
  createOrder,
  getMyOrders,
  getOrderById,
  cancelOrder,
  getAllOrders,
  updateOrderStatus
};
