const mongoose = require("mongoose");

const Order = require("../models/Order");
const Cart = require("../models/Cart");

// Finalize a successfully captured Razorpay payment
const finalizePayment = async ({
  orderId,
  razorpayOrderId,
  paymentId,
  amount,
  currency
}) => {
  const session = await mongoose.startSession();

  try {
    let finalizedOrder;

    await session.withTransaction(async () => {

      // 1. Find and lock the order through a conditional update
      const order = await Order.findOne({
        _id: orderId,
        razorpayOrderId,
        paymentMethod: "RAZORPAY"
      }).session(session);

      if (!order) {
        const error = new Error("Matching Razorpay order not found");
        error.statusCode = 404;
        throw error;
      }

      // 2. Validate payment amount and currency
      const expectedAmount = Math.round(order.totalAmount * 100);

      if (amount !== expectedAmount || currency !== "INR") {
        const error = new Error("Payment amount or currency mismatch");
        error.statusCode = 400;
        throw error;
      }

      // 3. Prevent a second payment from being attached to this order
      if (order.paymentStatus === "PAID") {
        if (order.paymentId !== paymentId) {
          const error = new Error(
            "This order has already been paid using another payment"
          );
          error.statusCode = 409;
          throw error;
        }

        finalizedOrder = order;
        return;
      }

      // 4. A cancelled order must not be confirmed
      if (order.orderStatus === "CANCELLED" || order.stockRestored) {
        const error = new Error(
          "Order was cancelled. This payment requires refund handling."
        );
        error.statusCode = 409;
        throw error;
      }

      if (order.paymentStatus !== "PENDING") {
        const error = new Error("Order is not awaiting payment");
        error.statusCode = 409;
        throw error;
      }

      // 5. Mark payment successful
      order.paymentId = paymentId;
      order.paymentStatus = "PAID";
      order.orderStatus = "CONFIRMED";

      await order.save({ session });

      // 6. Remove only unchanged ordered items from the cart
      const cart = await Cart.findOne({
        user: order.user
      }).session(session);

      if (cart) {
        cart.items = cart.items.filter(cartItem => {
          const orderedItem = order.items.find(
            item =>
              item.product.toString() ===
              cartItem.product.toString()
          );

          // Keep items that were not part of this order
          if (!orderedItem) {
            return true;
          }

          // Keep items whose quantity changed after checkout
          return cartItem.quantity !== orderedItem.quantity;
        });

        await cart.save({ session });
      }

      finalizedOrder = order;
    });

    return finalizedOrder;

  } finally {
    await session.endSession();
  }
};

module.exports = {
  finalizePayment
};
