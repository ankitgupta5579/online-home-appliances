const crypto = require("crypto");
const Order = require("../models/Order");
const WebhookEvent = require("../models/WebhookEvent");
const { finalizePayment } = require("../services/paymentService");

const handleRazorpayWebhook = async (req, res) => {
  try {
    // 1. Get signature and event ID
    const signature = req.headers["x-razorpay-signature"];
    const eventId = req.headers["x-razorpay-event-id"];

    // 2. Validate raw request body
    if (!Buffer.isBuffer(req.body)) {
      return res.status(400).json({
        message: "Invalid webhook request body",
      });
    }

    if (!signature || !eventId) {
      return res.status(400).json({
        message: "Missing webhook signature or event ID",
      });
    }

    if (!process.env.RAZORPAY_WEBHOOK_SECRET) {
      throw new Error("Razorpay webhook secret is not configured");
    }

    // 3. Generate expected signature
    const expectedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_WEBHOOK_SECRET)
      .update(req.body)
      .digest("hex");

    // 4. Verify signature
    const receivedBuffer = Buffer.from(signature, "hex");
    const expectedBuffer = Buffer.from(expectedSignature, "hex");

    if (
      receivedBuffer.length !== expectedBuffer.length ||
      !crypto.timingSafeEqual(receivedBuffer, expectedBuffer)
    ) {
      return res.status(401).json({
        message: "Invalid webhook signature",
      });
    }

    // 5. Parse body after signature verification
    const event = JSON.parse(req.body.toString("utf8"));

    // 6. Check duplicate event
    const existingEvent = await WebhookEvent.findOne({ eventId });

    if (existingEvent) {
      return res.status(200).json({
        message: "Webhook event already processed",
      });
    }

    const payment = event.payload?.payment?.entity;
    
    // 7. Handle successful payment
    let paymentResult = null;

    if (event.event === "payment.captured" && payment?.order_id) {
      const order = await Order.findOne({
        razorpayOrderId: payment.order_id,
        paymentMethod: "RAZORPAY",
      });

      if (order) {
        const expectedAmount = Math.round(order.totalAmount * 100);

        if (
          payment.amount !== expectedAmount ||
          payment.currency !== "INR"
        ) {
          return res.status(400).json({
            message: "Payment amount or currency mismatch",
          });
        }

        // Use the shared payment-finalization service
        paymentResult = await finalizePayment({
          orderId: order._id,
          razorpayOrderId: payment.order_id,
          paymentId: payment.id,
          amount: payment.amount,
          currency: payment.currency,
        });
      }
    }


    // 8. Handle failed payment
    if (event.event === "payment.failed" && payment?.order_id) {
      const order = await Order.findOne({
        razorpayOrderId: payment.order_id,
        paymentMethod: "RAZORPAY",
      });

      if (order) {
        const expectedAmount = Math.round(order.totalAmount * 100);

        if (
          payment.amount !== expectedAmount ||
          payment.currency !== "INR"
        ) {
          return res.status(400).json({
            message: "Payment amount or currency mismatch",
          });
        }

        // Do not overwrite an already successful or cancelled order.
        if (
          order.paymentStatus === "PENDING" &&
          order.orderStatus !== "CANCELLED" &&
          !order.stockRestored
        ) {
          order.paymentStatus = "FAILED";
          await order.save();
        }
      }
    }

    // 9. Record processed event
    await WebhookEvent.create({
      eventId,
      eventType: event.event,
    });

    return res.status(200).json({
    success: true,
    message: paymentResult?.refund
      ? "Payment captured. Refund initiated for cancelled order."
      : "Webhook processed successfully",
    refund: paymentResult?.refund || null,
});

  } catch (error) {
    // Simultaneous duplicate delivery
    if (error.code === 11000) {
      return res.status(200).json({
        message: "Webhook event already processed",
      });
    }

    console.error("Razorpay Webhook Error:", error.message);

    return res.status(500).json({
      message: "Webhook processing failed",
    });
  }
};

module.exports = { handleRazorpayWebhook };
