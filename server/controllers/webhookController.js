const crypto = require("crypto");
const Order = require("../models/Order");
const WebhookEvent = require("../models/WebhookEvent.js");

const handleRazorpayWebhook = async (req, res) => {
  try {
    // 1. Get the signature and event ID from headers
    const signature = req.headers["x-razorpay-signature"];
    const eventId = req.headers["x-razorpay-event-id"];

    // 2. Ensure the original raw body is available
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

    // 3. Generate the expected signature
    const expectedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_WEBHOOK_SECRET)
      .update(req.body)
      .digest("hex");

    // 4. Verify the signature safely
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

    // 5. Parse the body only after signature verification
    const event = JSON.parse(req.body.toString("utf8"));

    // 6. Ignore duplicate events
    const existingEvent = await WebhookEvent.findOne({ eventId });

    if (existingEvent) {
      return res.status(200).json({
        message: "Webhook event already processed"
      });
    }

    const payment = event.payload?.payment?.entity;

    if (
      ["payment.captured", "payment.failed"].includes(event.event) &&
      payment?.order_id
    ) {
      const order = await Order.findOne({
        razorpayOrderId: payment.order_id
      });

      if (order) {
        // Check that the payment belongs to the expected order
        const expectedAmount = Math.round(order.totalAmount * 100);

        if (
          payment.amount !== expectedAmount ||
          payment.currency !== "INR"
        ) {
          return res.status(400).json({
            message: "Payment amount or currency mismatch"
          });
        }

        if (event.event === "payment.captured") {
          // Never downgrade an already-paid order
          if (order.paymentStatus !== "PAID") {
            order.paymentStatus = "PAID";
            order.paymentId = payment.id;

            if (
              ["PENDING", "CONFIRMED"].includes(order.orderStatus)
            ) {
              order.orderStatus = "CONFIRMED";
            }

            await order.save();
          }
        }

        if (event.event === "payment.failed") {
          // A late failure event must not overwrite a successful payment
          if (order.paymentStatus !== "PAID") {
            order.paymentStatus = "FAILED";
            await order.save();
          }
        }
      }
    }

    // 7. Record the event after handling it
    await WebhookEvent.create({
      eventId,
      eventType: event.event
    });

    return res.status(200).json({
      message: "Webhook processed successfully"
    });

  } catch (error) {
    // Duplicate event ID caused by simultaneous delivery
    if (error.code === 11000) {
      return res.status(200).json({
        message: "Webhook event already processed"
      });
    }

    console.error("Razorpay Webhook Error:", error.message);

    return res.status(500).json({
      message: "Webhook processing failed"
    });
  }
};

module.exports = { handleRazorpayWebhook };