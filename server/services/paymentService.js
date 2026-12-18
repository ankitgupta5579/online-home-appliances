
const mongoose = require("mongoose");

const Order = require("../models/Order");
const Cart = require("../models/Cart");

const {
  confirmCouponRedemption,
  releaseCouponForOrder
} = require("./couponService");

const {
  initiateOrderRefund
} = require("./refundService");

const {
  notifyOrderCustomer
} = require("./orderNotificationService");

// FINALIZE A SUCCESSFULLY CAPTURED RAZORPAY PAYMENT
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
    let requiresRefund = false;
    let justConfirmed = false;

    await session.withTransaction(async () => {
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

      const expectedAmount = Math.round(order.totalAmount * 100);

      if (amount !== expectedAmount || currency !== "INR") {
        const error = new Error("Payment amount or currency mismatch");
        error.statusCode = 400;
        throw error;
      }

      // Idempotency: already-paid or refunded orders must not be finalized twice.
      if (order.paymentStatus === "PAID" || order.paymentStatus === "REFUNDED") {
        if (order.paymentId !== paymentId) {
          const error = new Error(
            "This order has already been paid using another payment"
          );
          error.statusCode = 409;
          throw error;
        }

        if (
          order.paymentStatus === "PAID" &&
          order.refundStatus !== "PROCESSED" &&
          (order.orderStatus === "CANCELLED" || order.stockRestored)
        ) {
          await releaseCouponForOrder(order._id, session);
          requiresRefund = true;
        }

        finalizedOrder = order;
        return;
      }

      // Payment captured after cancellation: record payment and refund it.
      if (
        order.orderStatus === "CANCELLED" ||
        order.stockRestored
      ) {
        order.paymentId = paymentId;
        order.paymentStatus = "PAID";

        await releaseCouponForOrder(order._id, session);
        await order.save({ session });

        requiresRefund = true;
        finalizedOrder = order;
        return;
      }

      if (order.paymentStatus !== "PENDING") {
        const error = new Error("Order is not awaiting payment");
        error.statusCode = 409;
        throw error;
      }

      // Mark the order paid.
      order.paymentId = paymentId;
      order.paymentStatus = "PAID";
      order.orderStatus = "CONFIRMED";
      order.paymentExpiresAt = null;
      justConfirmed = true;

      // Confirm reserved coupon usage.
      await confirmCouponRedemption(order._id, session);

      await order.save({ session });

      // Remove only unchanged ordered quantities from the cart.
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

          if (!orderedItem) return true;

          return cartItem.quantity !== orderedItem.quantity;
        });

        await cart.save({ session });
      }

      finalizedOrder = order;
    });

    // External Razorpay refund call must happen after transaction commits.
    if (requiresRefund) {
      const refundResult = await initiateOrderRefund({
        orderId: finalizedOrder._id,
        paymentId,
        reason: "Payment captured after order cancellation"
      });

      return {
        order: finalizedOrder,
        refund: refundResult
      };
    }

    if (justConfirmed) {
      await notifyOrderCustomer(finalizedOrder._id, "ORDER_CONFIRMED");
    }

    return {
      order: finalizedOrder,
      refund: null
    };
  } finally {
    await session.endSession();
  }
};

module.exports = {
  finalizePayment
};
