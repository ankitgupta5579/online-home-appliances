
const crypto = require("crypto");
const mongoose = require("mongoose");

const Order = require("../models/Order");
const WebhookEvent = require("../models/WebhookEvent");

const { finalizePayment } = require("../services/paymentService");
const { releaseCouponForOrder } = require("../services/couponService");
const { restoreStock } = require("../services/stockService");

const handleRazorpayWebhook = async (req, res) => {
  try {
    const signature = req.headers["x-razorpay-signature"];
    const eventId = req.headers["x-razorpay-event-id"];

    if (!Buffer.isBuffer(req.body)) {
      return res.status(400).json({
        message: "Invalid webhook request body"
      });
    }

    if (!signature || !eventId) {
      return res.status(400).json({
        message: "Missing webhook signature or event ID"
      });
    }

    if (!process.env.RAZORPAY_WEBHOOK_SECRET) {
      throw new Error("Razorpay webhook secret is not configured");
    }

    const expectedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_WEBHOOK_SECRET)
      .update(req.body)
      .digest("hex");

    if (typeof signature !== "string" || !/^[a-fA-F0-9]+$/.test(signature)) {
      return res.status(401).json({
        message: "Invalid webhook signature"
      });
    }

    const receivedBuffer = Buffer.from(signature, "hex");
    const expectedBuffer = Buffer.from(expectedSignature, "hex");

    if (
      receivedBuffer.length !== expectedBuffer.length ||
      !crypto.timingSafeEqual(receivedBuffer, expectedBuffer)
    ) {
      return res.status(401).json({
        message: "Invalid webhook signature"
      });
    }

    const event = JSON.parse(req.body.toString("utf8"));

    const existingEvent = await WebhookEvent.findOne({ eventId });

    if (existingEvent) {
      return res.status(200).json({
        message: "Webhook event already processed"
      });
    }

    const payment = event.payload?.payment?.entity;
    let paymentResult = null;

    // PAYMENT CAPTURED
    if (event.event === "payment.captured" && payment?.order_id) {
      const order = await Order.findOne({
        razorpayOrderId: payment.order_id,
        paymentMethod: "RAZORPAY"
      });

      if (order) {
        const expectedAmount = Math.round(order.totalAmount * 100);

        if (
          payment.amount !== expectedAmount ||
          payment.currency !== "INR"
        ) {
          return res.status(400).json({
            message: "Payment amount or currency mismatch"
          });
        }

        paymentResult = await finalizePayment({
          orderId: order._id,
          razorpayOrderId: payment.order_id,
          paymentId: payment.id,
          amount: payment.amount,
          currency: payment.currency
        });
      }
    }

    // PAYMENT FAILED: Keep PENDING so customer can retry inside checkout window;
    // abandoned orders expire automatically via orderCleanupService.
    if (event.event === "payment.failed" && payment?.order_id) {
      console.warn(
        `Razorpay payment attempt failed for order ${payment.order_id} (payment ${payment.id || "unknown"})`
      );
    }

    // REFUND PROCESSED / FAILED
    const refundEntity = event.payload?.refund?.entity;
    if (
      (event.event === "refund.processed" || event.event === "refund.failed") &&
      refundEntity?.payment_id
    ) {
      const nextRefundStatus =
        event.event === "refund.processed" ? "PROCESSED" : "FAILED";
      const updateFields = {
        refundStatus: nextRefundStatus,
        ...(refundEntity.id ? { refundId: refundEntity.id } : {}),
        ...(nextRefundStatus === "PROCESSED" ? { paymentStatus: "REFUNDED" } : {})
      };

      await Order.findOneAndUpdate(
        {
          paymentId: refundEntity.payment_id,
          paymentMethod: "RAZORPAY"
        },
        { $set: updateFields }
      );
    }

    await WebhookEvent.create({
      eventId,
      eventType: event.event
    });

    return res.status(200).json({
      success: true,
      message: paymentResult?.refund
        ? "Payment captured. Refund initiated for cancelled order."
        : "Webhook processed successfully",
      refund: paymentResult?.refund || null
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(200).json({
        message: "Webhook event already processed"
      });
    }

    console.error(
      "Razorpay Webhook Error:",
      error?.error?.description || error.message || error
    );

    return res.status(error.statusCode || 500).json({
      message: error.statusCode
        ? error.message || "Webhook processing failed"
        : "Webhook processing failed"
    });
  }
};

module.exports = {
  handleRazorpayWebhook
};
