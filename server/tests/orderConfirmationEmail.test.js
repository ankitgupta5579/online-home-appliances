const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const express = require("express");
const cookieParser = require("cookie-parser");
const jwt = require("jsonwebtoken");

const Order = require("../models/Order");
const Cart = require("../models/Cart");
const User = require("../models/User");
const emailService = require("../services/emailService");
const couponService = require("../services/couponService");
const {
  generateOrderInvoicePdf,
  formatInvoiceNumber,
  getInvoiceFilename,
} = require("../services/invoiceService");

const { notifyOrderCustomer } = require("../services/orderNotificationService");

test("generateOrderInvoicePdf creates a valid multi-item NIVAAS PDF buffer", async () => {
  const sampleOrder = {
    _id: "507f1f77bcf86cd799439011",
    orderNumber: "ORD-2026-9001",
    createdAt: "2026-12-14T10:00:00.000Z",
    paymentMethod: "RAZORPAY",
    paymentStatus: "PAID",
    orderStatus: "CONFIRMED",
    paymentId: "pay_NivaasTest123",
    subtotal: 73980,
    shippingFee: 0,
    discount: 2000,
    couponCode: "WELCOME2000",
    totalAmount: 71980,
    user: { name: "Ananya Sharma", email: "ananya@example.com" },
    shippingAddress: {
      fullName: "Ananya Sharma",
      phone: "9820145101",
      addressLine: "Flat 402, Sea View Residency",
      landmark: "Near Carter Road",
      city: "Mumbai",
      state: "Maharashtra",
      postalCode: "400050",
    },
    items: [
      {
        name: "Samsung 253L Double Door Refrigerator",
        brand: "Samsung",
        quantity: 1,
        price: 28990,
        lineTotal: 28990,
      },
      {
        name: "Carrier 1.5 Ton 5 Star Inverter Split AC",
        brand: "Carrier",
        quantity: 1,
        price: 44990,
        lineTotal: 44990,
      },
    ],
  };

  assert.equal(formatInvoiceNumber(sampleOrder), "INV-ORD-2026-9001");
  assert.equal(getInvoiceFilename(sampleOrder), "NIVAAS-Invoice-ORD-2026-9001.pdf");

  const pdfBuffer = await generateOrderInvoicePdf(sampleOrder);
  assert.equal(Buffer.isBuffer(pdfBuffer), true);
  assert.ok(pdfBuffer.length > 1000, "PDF buffer should be non-trivial size");
  assert.equal(pdfBuffer.subarray(0, 5).toString("utf8"), "%PDF-");
});

test("notifyOrderCustomer attaches PDF invoice for confirmation & payment events and skips for cancellation", async () => {
  const originalFindById = Order.findById;
  const originalSendOrderNotification = emailService.sendOrderNotification;

  const sentCalls = [];
  emailService.sendOrderNotification = async (payload) => {
    sentCalls.push(payload);
    return { sent: true, provider: "brevo", messageId: "<ord-test@brevo>" };
  };

  const orderDoc = {
    _id: "order-1",
    orderNumber: "ORD-TEST-101",
    createdAt: new Date().toISOString(),
    paymentMethod: "COD",
    paymentStatus: "PENDING",
    orderStatus: "CONFIRMED",
    subtotal: 28990,
    shippingFee: 0,
    discount: 0,
    totalAmount: 28990,
    shippingAddress: {
      fullName: "Ankit Gupta",
      phone: "9820145101",
      addressLine: "12 MG Road",
      city: "Bengaluru",
      state: "Karnataka",
      postalCode: "560001",
    },
    items: [
      {
        name: "Samsung 253L Double Door Refrigerator",
        brand: "Samsung",
        quantity: 1,
        price: 28990,
        lineTotal: 28990,
      },
    ],
    user: { name: "Ankit Gupta", email: "ankit@example.com" },
  };

  Order.findById = () => ({
    populate: async () => orderDoc,
  });

  try {
    const res = await notifyOrderCustomer("order-1", "ORDER_CONFIRMED");
    assert.equal(res.sent, true);
    assert.equal(sentCalls.length, 1);
    assert.equal(sentCalls[0].to, "ankit@example.com");
    assert.equal(sentCalls[0].event, "ORDER_CONFIRMED");
    assert.equal(sentCalls[0].attachments.length, 1);
    assert.equal(sentCalls[0].attachments[0].filename, "NIVAAS-Invoice-ORD-TEST-101.pdf");
    assert.equal(sentCalls[0].attachments[0].contentType, "application/pdf");
    assert.equal(sentCalls[0].attachments[0].content.subarray(0, 5).toString("utf8"), "%PDF-");

    // Cancelled orders should not attach an invoice PDF
    await notifyOrderCustomer("order-1", "CANCELLED");
    assert.equal(sentCalls.length, 2);
    assert.equal(sentCalls[1].attachments.length, 0);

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

test("emailService attaches base64 PDF payload when sending via Brevo", async () => {
  const prevBrevoKey = process.env.BREVO_API_KEY;
  const prevBrevoFrom = process.env.BREVO_FROM;
  const originalFetch = global.fetch;

  process.env.BREVO_API_KEY = "xkeysib_test_brevo_key";
  process.env.BREVO_FROM = "Nivaas Support <support@nivaas.example>";

  let sentBody = null;
  global.fetch = async (url, init) => {
    sentBody = JSON.parse(init.body);
    return {
      ok: true,
      status: 201,
      json: async () => ({ messageId: "<brevo-inv@smtp-relay>" }),
    };
  };

  try {
    const samplePdf = Buffer.from("%PDF-1.4\n%test");
    const result = await emailService.sendEmail({
      to: "buyer@example.com",
      subject: "Order Confirmed | ORD-123",
      text: "Hello",
      html: "<p>Hello</p>",
      attachments: [
        {
          filename: "NIVAAS-Invoice-ORD-123.pdf",
          content: samplePdf,
          contentType: "application/pdf",
        },
      ],
    });

    assert.equal(result.sent, true);
    assert.equal(result.provider, "brevo");
    assert.equal(Array.isArray(sentBody.attachment), true);
    assert.equal(sentBody.attachment.length, 1);
    assert.equal(sentBody.attachment[0].name, "NIVAAS-Invoice-ORD-123.pdf");
    assert.equal(sentBody.attachment[0].content, samplePdf.toString("base64"));
  } finally {
    global.fetch = originalFetch;
    if (prevBrevoKey === undefined) delete process.env.BREVO_API_KEY;
    else process.env.BREVO_API_KEY = prevBrevoKey;
    if (prevBrevoFrom === undefined) delete process.env.BREVO_FROM;
    else process.env.BREVO_FROM = prevBrevoFrom;
  }
});

test("finalizePayment sends ORDER_CONFIRMED once with PDF invoice when Razorpay order becomes PAID", async () => {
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
    subtotal: 40990,
    shippingFee: 0,
    discount: 0,
    paymentMethod: "RAZORPAY",
    razorpayOrderId: "order_rzp_123",
    paymentStatus: "PENDING",
    orderStatus: "PENDING",
    stockRestored: false,
    items: [
      {
        name: "Carrier 1.5 Ton Split AC",
        brand: "Carrier",
        quantity: 1,
        price: 40990,
        lineTotal: 40990,
      },
    ],
    shippingAddress: {
      fullName: "Ankit",
      phone: "9820145101",
      addressLine: "10 Park St",
      city: "Kolkata",
      state: "WB",
      postalCode: "700016",
    },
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
    assert.equal(sentCalls[0].attachments[0].filename, "NIVAAS-Invoice-ORD-RZP-2026.pdf");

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

test("GET /api/orders/:orderId/invoice enforces auth & ownership and streams a PDF", async () => {
  const prevJwtSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = process.env.JWT_SECRET || "test_jwt_secret_123";

  const ownerId = "507f1f77bcf86cd799439011";
  const otherUserId = "507f1f77bcf86cd799439022";
  const adminId = "507f1f77bcf86cd799439033";
  const orderId = "507f1f77bcf86cd799439044";

  const originalUserFindById = User.findById;
  const originalOrderFindById = Order.findById;

  const usersById = {
    [ownerId]: { _id: ownerId, name: "Owner", email: "owner@example.com", role: "customer", tokenVersion: 0, isActive: true },
    [otherUserId]: { _id: otherUserId, name: "Other", email: "other@example.com", role: "customer", tokenVersion: 0, isActive: true },
    [adminId]: { _id: adminId, name: "Admin", email: "admin@example.com", role: "admin", tokenVersion: 0, isActive: true },
  };

  User.findById = (id) => ({
    select: async () => usersById[String(id)] || null,
  });

  Order.findById = () => ({
    populate: async () => ({
      _id: orderId,
      orderNumber: "ORD-DL-500",
      createdAt: "2026-12-14T10:00:00.000Z",
      paymentMethod: "RAZORPAY",
      paymentStatus: "PAID",
      orderStatus: "CONFIRMED",
      subtotal: 28990,
      shippingFee: 0,
      discount: 0,
      totalAmount: 28990,
      user: { _id: ownerId, name: "Owner", email: "owner@example.com" },
      shippingAddress: {
        fullName: "Owner",
        phone: "9820145101",
        addressLine: "123 Street",
        city: "Mumbai",
        state: "MH",
        postalCode: "400001",
      },
      items: [{ name: "Test Fridge", brand: "Samsung", quantity: 1, price: 28990, lineTotal: 28990 }],
    }),
  });

  const orderRoutes = require("../routes/orderRoutes");
  const app = express();
  app.use(cookieParser());
  app.use("/api/orders", orderRoutes);

  const server = app.listen(0);
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  const signToken = (id) =>
    jwt.sign({ id, tokenVersion: 0 }, process.env.JWT_SECRET, { expiresIn: "1h" });

  try {
    // 1. Unauthenticated -> 401
    const unauth = await fetch(`${baseUrl}/api/orders/${orderId}/invoice`);
    assert.equal(unauth.status, 401);

    // 2. Other customer -> 403
    const forbidden = await fetch(`${baseUrl}/api/orders/${orderId}/invoice`, {
      headers: { Cookie: `nivaas_token=${signToken(otherUserId)}` },
    });
    assert.equal(forbidden.status, 403);

    // 3. Owning customer -> 200 PDF
    const okOwner = await fetch(`${baseUrl}/api/orders/${orderId}/invoice`, {
      headers: { Cookie: `nivaas_token=${signToken(ownerId)}` },
    });
    assert.equal(okOwner.status, 200);
    assert.equal(okOwner.headers.get("content-type"), "application/pdf");
    assert.match(okOwner.headers.get("content-disposition") || "", /NIVAAS-Invoice-ORD-DL-500\.pdf/);
    const buf = Buffer.from(await okOwner.arrayBuffer());
    assert.equal(buf.subarray(0, 5).toString("utf8"), "%PDF-");

    // 4. Admin -> 200 PDF
    const okAdmin = await fetch(`${baseUrl}/api/orders/${orderId}/invoice`, {
      headers: { Cookie: `nivaas_token=${signToken(adminId)}` },
    });
    assert.equal(okAdmin.status, 200);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    User.findById = originalUserFindById;
    Order.findById = originalOrderFindById;
    if (prevJwtSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = prevJwtSecret;
  }
});
