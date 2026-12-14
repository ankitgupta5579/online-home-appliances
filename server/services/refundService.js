const crypto = require("crypto");
const Order = require("../models/Order");
const razorpay = require("../config/razorpay");

// Initiate a full refund for an eligible cancelled order
const initiateOrderRefund = async ({
  orderId,
  paymentId,
  reason = "Order was cancelled after payment capture",
}) => {
  // 1. Find the order
  const order = await Order.findById(orderId);

  if (!order) {
    const error = new Error("Order not found");
    error.statusCode = 404;
    throw error;
  }

  // 2. Validate refund eligibility
  if (
    order.paymentMethod !== "RAZORPAY" ||
    order.paymentStatus !== "PAID" ||
    order.paymentId !== paymentId ||
    order.orderStatus !== "CANCELLED"
  ) {
    const error = new Error("Order is not eligible for a refund");
    error.statusCode = 409;
    throw error;
  }

  // 3. Avoid duplicate successful refunds
  if (order.refundStatus === "PROCESSED") {
    return {
      success: true,
      alreadyProcessed: true,
      refundId: order.refundId,
      refundStatus: order.refundStatus,
    };
  }

  // 4. Verify the payment is actually captured at Razorpay
  const payment = await razorpay.payments.fetch(paymentId);

  if (
    payment.status !== "captured" ||
    payment.order_id !== order.razorpayOrderId ||
    payment.amount !== Math.round(order.totalAmount * 100) ||
    payment.currency !== "INR"
  ) {
    const error = new Error(
      "Razorpay payment is not eligible for a refund"
    );
    error.statusCode = 409;
    throw error;
  }

  // 5. Claim refund operation
  if (order.refundStatus === "NONE") {
    const claimedOrder = await Order.findOneAndUpdate(
      {
        _id: order._id,
        paymentStatus: "PAID",
        paymentId,
        orderStatus: "CANCELLED",
        refundStatus: "NONE",
      },
      {
        $set: {
          refundStatus: "PENDING",
          refundAmount: order.totalAmount,
          refundReason: reason,
        },
      },
      { new: true }
    );

    if (!claimedOrder) {
      const latestOrder = await Order.findById(order._id);

      if (latestOrder?.refundStatus === "PROCESSED") {
        return {
          success: true,
          alreadyProcessed: true,
          refundId: latestOrder.refundId,
          refundStatus: latestOrder.refundStatus,
        };
      }

      if (latestOrder?.refundStatus !== "PENDING") {
        throw new Error("Unable to claim refund operation");
      }
    }
  }

  // 6. Reload latest order
  const latestOrder = await Order.findById(order._id);

  if (latestOrder.refundStatus === "PROCESSED") {
    return {
      success: true,
      alreadyProcessed: true,
      refundId: latestOrder.refundId,
      refundStatus: latestOrder.refundStatus,
    };
  }

  if (latestOrder.refundStatus !== "PENDING") {
    throw new Error("Refund is not in a pending state");
  }

  // 7. Generate a stable idempotency key
  const idempotencyKey = crypto
    .createHash("sha256")
    .update(`refund_${latestOrder._id}_${paymentId}`)
    .digest("hex");

  // 8. Prepare the exact same request body for every retry
  const refundAmount = Math.round(
    latestOrder.refundAmount * 100
  );

  const refundRequest = {
    amount: refundAmount,
    speed: "normal",
    receipt: `refund_${latestOrder.orderNumber}`,
    notes: {
      orderNumber: latestOrder.orderNumber,
      reason: latestOrder.refundReason,
      idempotencyKey,
    },
  };

  // 9. Create refund (Razorpay SDK expects params as 2nd arg; DB lock enforces single attempt)
  let refund;
  try {
    refund = await razorpay.payments.refund(paymentId, refundRequest);
  } catch (sdkError) {
    const err = new Error(
      sdkError?.error?.description ||
        sdkError?.message ||
        "Razorpay refund initiation failed"
    );
    err.statusCode = sdkError?.statusCode || 502;
    throw err;
  }

  // 10. Save Razorpay refund details
  const isProcessed = refund.status === "processed";
  const updatedOrder = await Order.findOneAndUpdate(
    {
      _id: latestOrder._id,
      paymentId,
      refundStatus: "PENDING",
    },
    {
      $set: {
        refundId: refund.id,
        refundStatus: isProcessed ? "PROCESSED" : "PENDING",
        ...(isProcessed ? { paymentStatus: "REFUNDED" } : {}),
      },
    },
    { new: true }
  );

  return {
    success: true,
    refundId: refund.id,
    refundStatus: updatedOrder?.refundStatus || "PENDING",
    refundAmount: latestOrder.refundAmount,
  };
};

module.exports = {
  initiateOrderRefund,
};
