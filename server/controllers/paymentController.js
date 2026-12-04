const crypto = require("crypto");

const razorpay = require("../config/razorpay");
const Order = require("../models/Order");
const Cart = require("../models/Cart");

// CREATE RAZORPAY PAYMENT ORDER
const createPaymentOrder = async (req, res) => {
  try {
    const { orderId } = req.body;

    if (!orderId) {
      return res.status(400).json({
        message: "Order ID is required"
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

    if (order.paymentStatus !== "PENDING") {
      return res.status(400).json({
        message: "This order is not awaiting payment"
      });
    }

    // Reuse an existing Razorpay order if one was already created
    if (!order.razorpayOrderId) {
      const razorpayOrder = await razorpay.orders.create({
        amount: Math.round(order.totalAmount * 100),
        currency: "INR",
        receipt: order.orderNumber,
        notes: {
          localOrderId: order._id.toString(),
          orderNumber: order.orderNumber
        }
      });

      order.razorpayOrderId = razorpayOrder.id;
      await order.save();
    }

    return res.status(200).json({
      message: "Payment order created successfully",
      keyId: process.env.RAZORPAY_KEY_ID,
      razorpayOrderId: order.razorpayOrderId,
      amount: Math.round(order.totalAmount * 100),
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

// VERIFY RAZORPAY PAYMENT
const verifyPayment = async (req, res) => {
  try {
    const {
      orderId,
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature
    } = req.body;

    if (
      !orderId ||
      !razorpay_order_id ||
      !razorpay_payment_id ||
      !razorpay_signature
    ) {
      return res.status(400).json({
        message: "All payment verification fields are required"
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

    if (
      order.paymentMethod !== "RAZORPAY" ||
      order.razorpayOrderId !== razorpay_order_id
    ) {
      return res.status(400).json({
        message: "Payment order does not match"
      });
    }

    if (order.paymentStatus === "PAID") {
      return res.status(200).json({
        message: "Payment already verified",
        order
      });
    }

    // Generate expected signature using the server secret
    const expectedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    // Compare signatures safely
    const expectedBuffer = Buffer.from(expectedSignature, "hex");
    const receivedBuffer = Buffer.from(razorpay_signature, "hex");

    const signatureIsValid =
      expectedBuffer.length === receivedBuffer.length &&
      crypto.timingSafeEqual(expectedBuffer, receivedBuffer);

    if (!signatureIsValid) {
      return res.status(400).json({
        message: "Payment signature verification failed"
      });
    }

    // Confirm the payment with Razorpay's API as well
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
        message: "Payment has not been successfully captured"
      });
    }

    order.paymentId = razorpay_payment_id;
    order.paymentStatus = "PAID";
    order.orderStatus = "CONFIRMED";

    await order.save();

    // Remove only unchanged cart items that were included in this order.
    // This avoids deleting cart changes made while payment was pending.
    const cart = await Cart.findOne({ user: req.user._id });

    if (cart) {
      for (const orderedItem of order.items) {
        const cartItem = cart.items.find(
          item =>
            item.product.toString() === orderedItem.product.toString() &&
            item.quantity === orderedItem.quantity
        );

        if (cartItem) {
          cart.items = cart.items.filter(
            item => item !== cartItem
          );
        }
      }

      await cart.save();
    }

    return res.status(200).json({
      message: "Payment verified successfully",
      order
    });
  } catch (error) {
    console.error("Verify Payment Error:", error);

    return res.status(500).json({
      message: "Payment verification failed"
    });
  }
};

module.exports = {
  createPaymentOrder,
  verifyPayment
};
