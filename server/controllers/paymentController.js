
const crypto = require("crypto");
const mongoose = require("mongoose");

const { finalizePayment } = require("../services/paymentService");
const razorpay = require("../config/razorpay");
const Order = require("../models/Order");

const createPaymentOrder = async (req, res) => {
  try {
    const { orderId } = req.body || {};

    if (!orderId || !mongoose.Types.ObjectId.isValid(orderId)) {
      return res.status(400).json({
        message: "A valid order ID is required"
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

    if (order.paymentMethod !== "RAZORPAY") {
      return res.status(400).json({
        message: "This order does not use Razorpay"
      });
    }

    if (
      order.paymentStatus !== "PENDING" ||
      order.orderStatus === "CANCELLED" ||
      order.stockRestored
    ) {
      return res.status(400).json({
        message: "This order is not awaiting payment"
      });
    }

    if (order.paymentExpiresAt && order.paymentExpiresAt <= new Date()) {
      return res.status(409).json({
        message: "This payment session has expired. Please place a new order."
      });
    }

    const amountInPaise = Math.round(Number(order.totalAmount || 0) * 100);
    if (amountInPaise < 100) {
      return res.status(400).json({
        message: "Online payment requires an order total of at least ₹1"
      });
    }

    let activeRazorpayOrderId = order.razorpayOrderId;
    if (!activeRazorpayOrderId) {
      const razorpayOrder = await razorpay.orders.create({
        amount: amountInPaise,
        currency: "INR",
        receipt: order.orderNumber,
        notes: {
          localOrderId: order._id.toString(),
          orderNumber: order.orderNumber
        }
      });

      const updatedOrder = await Order.findOneAndUpdate(
        {
          _id: order._id,
          $or: [{ razorpayOrderId: null }, { razorpayOrderId: { $exists: false } }]
        },
        { $set: { razorpayOrderId: razorpayOrder.id } },
        { new: true }
      );

      activeRazorpayOrderId = updatedOrder
        ? updatedOrder.razorpayOrderId
        : (await Order.findById(order._id).select("razorpayOrderId"))?.razorpayOrderId ||
          razorpayOrder.id;
    }

    return res.status(200).json({
      message: "Payment order created successfully",
      keyId: process.env.RAZORPAY_KEY_ID,
      razorpayOrderId: activeRazorpayOrderId,
      amount: amountInPaise,
      currency: "INR",
      orderId: order._id
    });
  } catch (error) {
    console.error("Create Payment Order Error:", error);

    return res.status(500).json({
      message: "Failed to create payment order"
    });
  }
};

const verifyPayment = async (req, res) => {
  try {
    const {
      orderId,
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature
    } = req.body || {};

    if (
      !orderId ||
      !mongoose.Types.ObjectId.isValid(orderId) ||
      !razorpay_order_id ||
      !razorpay_payment_id ||
      !razorpay_signature
    ) {
      return res.status(400).json({
        success: false,
        message: "All payment verification fields are required"
      });
    }

    const order = await Order.findOne({
      _id: orderId,
      user: req.user._id,
      paymentMethod: "RAZORPAY",
      razorpayOrderId: razorpay_order_id
    });

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Matching order not found"
      });
    }

    const secret = process.env.RAZORPAY_KEY_SECRET;

    if (!secret) {
      throw new Error("Razorpay key secret is not configured");
    }

    if (
      typeof razorpay_signature !== "string" ||
      !/^[a-fA-F0-9]+$/.test(razorpay_signature)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment signature"
      });
    }

    const generatedSignature = crypto
      .createHmac("sha256", secret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    const signatureBuffer = Buffer.from(generatedSignature, "hex");
    const receivedBuffer = Buffer.from(razorpay_signature, "hex");

    if (
      signatureBuffer.length !== receivedBuffer.length ||
      !crypto.timingSafeEqual(signatureBuffer, receivedBuffer)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment signature"
      });
    }

    const payment = await razorpay.payments.fetch(
      razorpay_payment_id
    );

    if (
      payment.order_id !== razorpay_order_id ||
      payment.status !== "captured" ||
      payment.amount !== Math.round(order.totalAmount * 100) ||
      payment.currency !== "INR"
    ) {
      return res.status(400).json({
        success: false,
        message: "Payment details could not be verified"
      });
    }

    const result = await finalizePayment({
      orderId: order._id,
      razorpayOrderId: razorpay_order_id,
      paymentId: razorpay_payment_id,
      amount: payment.amount,
      currency: payment.currency
    });

    return res.status(200).json({
      success: true,
      message: result.refund
        ? "Payment received, but the order was cancelled. Refund initiated."
        : "Payment verified successfully",
      order: result.order,
      refund: result.refund
    });
  } catch (error) {
    console.error("Payment Verification Error:", error);

    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.statusCode
        ? error.message || "Payment verification failed"
        : "Payment verification failed"
    });
  }
};

module.exports = {
  createPaymentOrder,
  verifyPayment
};
