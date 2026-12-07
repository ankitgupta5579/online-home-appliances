const mongoose = require("mongoose");
const crypto = require("crypto");

const Order = require("../models/Order");
const Cart = require("../models/Cart");
const Product = require("../models/Product");
const Address = require("../models/Address");

const {
  reserveStock,
  restoreStock
} = require("../services/stockService");

// Generate a unique-looking order number
const generateOrderNumber = () => {
  return `ORD-${Date.now()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
};


// ORDER PRICE PREVIEW
const getOrderPreview = async (req, res) => {
  try {
    // 1. Fetch the logged-in customer's cart
    const cart = await Cart.findOne({
      user: req.user._id
    }).populate("items.product");

    // 2. Check whether cart exists
    if (!cart || cart.items.length === 0) {
      return res.status(400).json({
        message: "Your cart is empty"
      });
    }

    let subtotal = 0;

    // 3. Validate products and calculate subtotal
    for (const item of cart.items) {
      const product = item.product;

      if (!product || !product.isActive) {
        return res.status(400).json({
          message: "One or more products are no longer available"
        });
      }

      if (
        !Number.isInteger(item.quantity) ||
        item.quantity <= 0
      ) {
        return res.status(400).json({
          message: "Invalid product quantity"
        });
      }

      if (product.stockQuantity < item.quantity) {
        return res.status(409).json({
          message: `${product.name} does not have enough stock`
        });
      }

      subtotal += product.price * item.quantity;
    }

    // 4. Calculate delivery charge
    const deliveryCharge = subtotal >= 1000 ? 0 : 50;

    // 5. Coupon support is not implemented yet
    const discount = 0;

    // 6. Calculate final amount
    const totalAmount = subtotal + deliveryCharge - discount;

    // 7. Return preview
    return res.status(200).json({
      message: "Order preview calculated successfully",
      subtotal,
      discount,
      deliveryCharge,
      totalAmount,
      appliedCoupon: null,
      couponError: null
    });

  } catch (error) {
    console.error("Order Preview Error:", error);

    return res.status(500).json({
      message: "Failed to calculate order preview"
    });
  }
};


// CREATE ORDER
const createOrder = async (req, res) => {
  const session = await mongoose.startSession();

  try {
    const { addressId, paymentMethod } = req.body;

    // 1. Validate address ID
    if (!addressId || !mongoose.Types.ObjectId.isValid(addressId)) {
      return res.status(400).json({
        message: "Please provide a valid address ID"
      });
    }

    // 2. Validate payment method
    if (!["COD", "RAZORPAY"].includes(paymentMethod)) {
      return res.status(400).json({
        message: "Payment method must be COD or RAZORPAY"
      });
    }

    let createdOrder;

    // 3. Start MongoDB transaction
    await session.withTransaction(async () => {

      // 4. Find address belonging to logged-in customer
      const address = await Address.findOne({
        _id: addressId,
        user: req.user._id
      }).session(session);

      if (!address) {
        const error = new Error("Delivery address not found");
        error.statusCode = 404;
        throw error;
      }

      // 5. Get customer's cart
      const cart = await Cart.findOne({
        user: req.user._id
      })
        .session(session)
        .populate({
          path: "items.product",
          options: { session }
        });

      if (!cart || cart.items.length === 0) {
        const error = new Error("Your cart is empty");
        error.statusCode = 400;
        throw error;
      }

      let subtotal = 0;
      const orderItems = [];

      // 6. Validate products and calculate prices
      for (const cartItem of cart.items) {
        const product = cartItem.product;

        if (!product || !product.isActive) {
          const error = new Error(
            "One or more products are no longer available"
          );
          error.statusCode = 400;
          throw error;
        }

        if (
          !Number.isInteger(cartItem.quantity) ||
          cartItem.quantity <= 0
        ) {
          const error = new Error("Invalid product quantity");
          error.statusCode = 400;
          throw error;
        }

        if (product.stockQuantity < cartItem.quantity) {
          const error = new Error(
            `${product.name} does not have enough stock`
          );
          error.statusCode = 409;
          throw error;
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

      // 7. Calculate shipping and total
      const shippingFee = subtotal >= 1000 ? 0 : 50;
      const discount = 0;
      const totalAmount = subtotal + shippingFee - discount;

      // 8. Save address snapshot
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

      // 9. Create order inside transaction
      const order = new Order({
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
        orderStatus:
          paymentMethod === "COD" ? "CONFIRMED" : "PENDING",
        stockDeducted: false,
        stockRestored: false
      });

      await order.save({ session });

      // 10. Reserve stock inside the same transaction
      await reserveStock(order, session);

      // 11. Clear cart only for COD orders
      // Razorpay orders retain their cart until payment succeeds.
      if (paymentMethod === "COD") {
        cart.items = [];
        await cart.save({ session });
      }

      createdOrder = order;
    });

    // 12. Return successful response after transaction commits
    return res.status(201).json({
      message: "Order created and stock reserved successfully",
      order: createdOrder
    });

  } catch (error) {
    console.error("Create Order Error:", error);

    return res.status(error.statusCode || 500).json({
      message: error.statusCode
        ? error.message
        : "Failed to create order"
    });

  } finally {
    await session.endSession();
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
  const session = await mongoose.startSession();

  try {
    const { orderId } = req.params;

    // 1. Validate order ID
    if (!mongoose.Types.ObjectId.isValid(orderId)) {
      return res.status(400).json({
        message: "Invalid order ID"
      });
    }

    let cancelledOrder;

    // 2. Start transaction
    await session.withTransaction(async () => {

      // 3. Find order belonging to logged-in customer
      const order = await Order.findOne({
        _id: orderId,
        user: req.user._id
      }).session(session);

      if (!order) {
        const error = new Error("Order not found");
        error.statusCode = 404;
        throw error;
      }

      // 4. Check whether order can be cancelled
      if (!["PENDING", "CONFIRMED"].includes(order.orderStatus)) {
        const error = new Error(
          "This order can no longer be cancelled"
        );
        error.statusCode = 400;
        throw error;
      }

      // 5. Prevent cancellation of paid orders
      if (order.paymentStatus === "PAID") {
        const error = new Error(
          "Paid orders require a refund process before cancellation"
        );
        error.statusCode = 400;
        throw error;
      }

      // 6. Restore previously deducted stock
      await restoreStock(order, session);

      // 7. Update order status
      order.orderStatus = "CANCELLED";

      await order.save({ session });

      cancelledOrder = order;
    });

    // 8. Send response after transaction commits
    return res.status(200).json({
      message: "Order cancelled and stock restored successfully",
      order: cancelledOrder
    });

  } catch (error) {
    console.error("Cancel Order Error:", error);

    return res.status(error.statusCode || 500).json({
      message: error.statusCode
        ? error.message
        : "Failed to cancel order"
    });

  } finally {
    await session.endSession();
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
  const session = await mongoose.startSession();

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

    // 1. Validate order ID
    if (!mongoose.Types.ObjectId.isValid(orderId)) {
      return res.status(400).json({
        message: "Invalid order ID"
      });
    }

    // 2. Validate requested status
    if (!allowedStatuses.includes(orderStatus)) {
      return res.status(400).json({
        message: "Invalid order status"
      });
    }

    let updatedOrder;

    // 3. Start transaction
    await session.withTransaction(async () => {

      // 4. Find order
      const order = await Order.findById(orderId).session(session);

      if (!order) {
        const error = new Error("Order not found");
        error.statusCode = 404;
        throw error;
      }

      // 5. Prevent updating cancelled orders
      if (order.orderStatus === "CANCELLED") {
        const error = new Error(
          "A cancelled order cannot be updated"
        );
        error.statusCode = 400;
        throw error;
      }

      // 6. Handle admin cancellation
      if (orderStatus === "CANCELLED") {

        if (order.paymentStatus === "PAID") {
          const error = new Error(
            "Paid orders require a refund process before cancellation"
          );
          error.statusCode = 400;
          throw error;
        }

        if (!["PENDING", "CONFIRMED"].includes(order.orderStatus)) {
          const error = new Error(
            "This order can no longer be cancelled"
          );
          error.statusCode = 400;
          throw error;
        }

        // Restore stock inside the transaction
        await restoreStock(order, session);
      }

      // 7. Update order status
      order.orderStatus = orderStatus;

      await order.save({ session });

      updatedOrder = order;
    });

    // 8. Send response after transaction commits
    return res.status(200).json({
      message: orderStatus === "CANCELLED"
        ? "Order cancelled and stock restored successfully"
        : "Order status updated successfully",
      order: updatedOrder
    });

  } catch (error) {
    console.error("Update Order Status Error:", error);

    return res.status(error.statusCode || 500).json({
      message: error.statusCode
        ? error.message
        : "Failed to update order status"
    });

  } finally {
    await session.endSession();
  }
};


module.exports = {
  createOrder,
  getOrderPreview,
  getMyOrders,
  getOrderById,
  cancelOrder,
  getAllOrders,
  updateOrderStatus
};
