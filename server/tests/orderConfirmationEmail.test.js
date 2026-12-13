const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const Order = require("../models/Order");
const Cart = require("../models/Cart");
const emailService = require("../services/emailService");
const couponService = require("../services/couponService");

const { notifyOrderCustomer } = require("../services/orderNotificationService");

test("notifyOrderCustomer populates user email and triggers sendOrderNotification safely", async () => {
  const originalFindById = Order.findById;
  const originalSendOrderNotification = emailService.sendOrderNotification;

  const sentCalls = [];
  emailService.sendOrderNotification = async (payload) => {
    sentCalls.push(payload);
    return { sent: true, provider: "brevo", messageId: "<ord-test@brevo>" };
  };

  Order.findById = () => ({
    populate: async () => ({
      _id: "order-1",
      orderNumber: "ORD-TEST-101",
      totalAmount: 28990,
      user: { name: "Ankit Gupta", email: "ankit@example.com" },
    }),
  });

  try {
    const res = await notifyOrderCustomer("order-1", "ORDER_CONFIRMED");
    assert.equal(res.sent, true);
    assert.equal(sentCalls.length, 1);
    assert.equal(sentCalls[0].to, "ankit@example.com");
    assert.equal(sentCalls[0].name, "Ankit Gupta");
    assert.equal(sentCalls[0].event, "ORDER_CONFIRMED");

    // Provider error should be caught and never throw to checkout/payment caller
    emailService.sendOrderNotification = async () => {
      throw new Error("Simulated Brevo timeout");
    };
    const errRes = await notifyOrderCustomer("order-1", "ORDER_CONFIRMED");
    assert.equal(errRes.sent, false);
    assert.equal(errRes.error, "Simulated Brevo timeout");

    // Missing customer email returns safely without calling emailService
    Order.findById = () => ({
      populate: async () => ({
        _id: "order-2",
        orderNumber: "ORD-TEST-102",
        user: null,
      }),
    });
    const missingRes = await notifyOrderCustomer("order-2", "ORDER_CONFIRMED");
    assert.equal(missingRes.sent, false);
    assert.equal(missingRes.reason, "MISSING_EMAIL");
  } finally {
    Order.findById = originalFindById;
    emailService.sendOrderNotification = originalSendOrderNotification;
  }
});

test("finalizePayment sends ORDER_CONFIRMED once when Razorpay order becomes PAID", async () => {
  const originalStartSession = mongoose.startSession;
  const originalOrderFindOne = Order.findOne;
  const originalOrderFindById = Order.findById;
  const originalCartFindOne = Cart.findOne;
  const originalConfirmCoupon = couponService.confirmCouponRedemption;
  const originalSendOrderNotification = emailService.sendOrderNotification;
  const prevKeyId = process.env.RAZORPAY_KEY_ID;
  const prevKeySecret = process.env.RAZORPAY_KEY_SECRET;

  process.env.RAZORPAY_KEY_ID = process.env.RAZORPAY_KEY_ID || "rzp_test_dummy";
  process.env.RAZORPAY_KEY_SECRET =
    process.env.RAZORPAY_KEY_SECRET || "rzp_test_secret";

  const mockOrder = {
    _id: "507f1f77bcf86cd799439011",
    orderNumber: "ORD-RZP-2026",
    user: "507f1f77bcf86cd799439099",
    totalAmount: 40990,
    paymentMethod: "RAZORPAY",
    razorpayOrderId: "order_rzp_123",
    paymentStatus: "PENDING",
    orderStatus: "PENDING",
    stockRestored: false,
    items: [],
    save: async () => mockOrder,
  };

  const sentCalls = [];
  emailService.sendOrderNotification = async (payload) => {
    sentCalls.push(payload);
    return { sent: true, provider: "brevo" };
  };

  couponService.confirmCouponRedemption = async () => {};
  const { finalizePayment } = require("../services/paymentService");

  mongoose.startSession = async () => ({
    withTransaction: async (fn) => fn(),
    endSession: async () => {},
  });

  Order.findOne = () => ({
    session: async () => mockOrder,
  });

  Order.findById = () => ({
    populate: async () => ({
      ...mockOrder,
      user: { name: "Ankit", email: "ankit@example.com" },
    }),
  });

  Cart.findOne = () => ({
    session: async () => null,
  });

  try {
    const first = await finalizePayment({
      orderId: mockOrder._id,
      razorpayOrderId: "order_rzp_123",
      paymentId: "pay_123",
      amount: 4099000,
      currency: "INR",
    });

    assert.equal(first.refund, null);
    assert.equal(mockOrder.paymentStatus, "PAID");
    assert.equal(mockOrder.orderStatus, "CONFIRMED");
    assert.equal(sentCalls.length, 1);
    assert.equal(sentCalls[0].event, "ORDER_CONFIRMED");
    assert.equal(sentCalls[0].to, "ankit@example.com");

    // Second idempotent call (e.g. webhook after verifyPayment) must NOT send duplicate email
    const replay = await finalizePayment({
      orderId: mockOrder._id,
      razorpayOrderId: "order_rzp_123",
      paymentId: "pay_123",
      amount: 4099000,
      currency: "INR",
    });
    assert.equal(replay.refund, null);
    assert.equal(sentCalls.length, 1);
  } finally {
    mongoose.startSession = originalStartSession;
    Order.findOne = originalOrderFindOne;
    Order.findById = originalOrderFindById;
    Cart.findOne = originalCartFindOne;
    couponService.confirmCouponRedemption = originalConfirmCoupon;
    emailService.sendOrderNotification = originalSendOrderNotification;
    if (prevKeyId === undefined) delete process.env.RAZORPAY_KEY_ID;
    else process.env.RAZORPAY_KEY_ID = prevKeyId;
    if (prevKeySecret === undefined) delete process.env.RAZORPAY_KEY_SECRET;
    else process.env.RAZORPAY_KEY_SECRET = prevKeySecret;
  }
});
