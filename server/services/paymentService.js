const mongoose = require("mongoose");

const Order = require("../models/Order");
const Cart = require("../models/Cart");

const {
  initiateOrderRefund,
} = require("./refundService");

// Finalize a successfully captured Razorpay payment
const finalizePayment = async ({
  orderId,
  razorpayOrderId,
  paymentId,
  amount,
  currency,
}) => {
  const session = await mongoose.startSession();

  try {
    let finalizedOrder;
    let requiresRefund = false;

    await session.withTransaction(async () => {
      // 1. Find the matching local order
      const order = await Order.findOne({
        _id: orderId,
        razorpayOrderId,
        paymentMethod: "RAZORPAY",
      }).session(session);

      if (!order) {
        const error = new Error("Matching Razorpay order not found");
        error.statusCode = 404;
        throw error;
      }

      // 2. Validate amount and currency
      const expectedAmount = Math.round(order.totalAmount * 100);

      if (amount !== expectedAmount || currency !== "INR") {
        const error = new Error("Payment amount or currency mismatch");
        error.statusCode = 400;
        throw error;
      }

      // 3. Handle an already-paid order
      if (order.paymentStatus === "PAID") {
        if (order.paymentId !== paymentId) {
          const error = new Error(
            "This order has already been paid using another payment"
          );
          error.statusCode = 409;
          throw error;
        }

        // If the order was cancelled, ensure refund processing is retried.
        if (order.orderStatus === "CANCELLED" || order.stockRestored) {
          requiresRefund = true;
        }

        finalizedOrder = order;
        return;
      }

      // 4. Handle payment captured after cancellation
      if (order.orderStatus === "CANCELLED" || order.stockRestored) {
        order.paymentId = paymentId;
        order.paymentStatus = "PAID";

        // IMPORTANT:
        // Do not change CANCELLED to CONFIRMED.
        // Do not deduct stock again.
        await order.save({ session });

        requiresRefund = true;
        finalizedOrder = order;
        return;
      }

      // 5. Ensure the order is awaiting payment
      if (order.paymentStatus !== "PENDING") {
        const error = new Error("Order is not awaiting payment");
        error.statusCode = 409;
        throw error;
      }

      // 6. Finalize normal successful payment
      order.paymentId = paymentId;
      order.paymentStatus = "PAID";
      order.orderStatus = "CONFIRMED";

      await order.save({ session });

      // 7. Remove only unchanged ordered items from the cart
      const cart = await Cart.findOne({
        user: order.user,
      }).session(session);

      if (cart) {
        cart.items = cart.items.filter((cartItem) => {
          const orderedItem = order.items.find(
            (item) =>
              item.product.toString() ===
              cartItem.product.toString()
          );

          if (!orderedItem) {
            return true;
          }

          return cartItem.quantity !== orderedItem.quantity;
        });

        await cart.save({ session });
      }

      finalizedOrder = order;
    });

    // 8. Initiate refund AFTER the transaction commits
    // Never call an external Razorpay API inside a MongoDB transaction.
    if (requiresRefund) {
      const refundResult = await initiateOrderRefund({
        orderId: finalizedOrder._id,
        paymentId,
        reason: "Payment captured after order cancellation",
      });

      return {
        order: finalizedOrder,
        refund: refundResult,
      };
    }

    return {
      order: finalizedOrder,
      refund: null,
    };

  } finally {
    await session.endSession();
  }
};

module.exports = {
  finalizePayment,
};
