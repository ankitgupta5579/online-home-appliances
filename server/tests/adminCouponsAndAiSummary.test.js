const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("http");
const path = require("path");
const express = require("express");
const jwt = require("jsonwebtoken");

require("dotenv").config({ path: path.resolve(__dirname, "..", ".env") });

const Coupon = require("../models/Coupon");
const CouponRedemption = require("../models/couponRedemption");
const Cart = require("../models/Cart");
const User = require("../models/User");
const geminiService = require("../services/geminiService");
const aiRoutes = require("../routes/aiRoutes");
const { createCoupon, updateCoupon, getAvailableCoupons } = require("../controllers/couponController");

const createMockRes = () => {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
};

const getFutureDateString = (daysAhead = 30) => {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + daysAhead);
  return date.toISOString().slice(0, 10);
};

test("couponController clears maxDiscount on flat coupons and sets end-of-day UTC expiry", async (t) => {
  const createdPayloads = [];
  t.mock.method(Coupon, "create", async (payload) => {
    createdPayloads.push(payload);
    return { _id: "65f1a2b3c4d5e6f7a8b9c099", ...payload };
  });

  const expiryStr = getFutureDateString(30);
  const req = {
    body: {
      code: " nivaas1000 ",
      description: "Flat ₹1,000 off orders above ₹10,000",
      discountType: "flat",
      value: 1000,
      minOrderAmount: 10000,
      maxDiscount: 5000, // Stale UI cap should be ignored/cleared for flat coupons
      expiresAt: expiryStr,
      perUserLimit: 1,
    },
  };
  const res = createMockRes();

  await createCoupon(req, res);

  assert.equal(res.statusCode, 201);
  assert.equal(createdPayloads.length, 1);
  assert.equal(createdPayloads[0].code, "NIVAAS1000");
  assert.equal(createdPayloads[0].maxDiscount, null);
  assert.equal(
    createdPayloads[0].expiresAt.toISOString(),
    `${expiryStr}T23:59:59.999Z`
  );

  // Reject spaces/invalid code format cleanly with 400
  const badCodeRes = createMockRes();
  await createCoupon(
    {
      body: {
        ...req.body,
        code: "BAD CODE!",
      },
    },
    badCodeRes
  );
  assert.equal(badCodeRes.statusCode, 400);
  assert.ok(badCodeRes.body.message.includes("3 to 20 characters"));
});

test("couponController updateCoupon preserves maxDiscount for percent coupons and clears when switched to flat", async (t) => {
  const couponId = "65f1a2b3c4d5e6f7a8b9c099";
  t.mock.method(Coupon, "findById", async () => ({
    _id: couponId,
    code: "FESTIVE10",
    description: "10% off up to ₹3,000",
    discountType: "percent",
    value: 10,
    minOrderAmount: 10000,
    maxDiscount: 3000,
    perUserLimit: 1,
    expiresAt: new Date(`${getFutureDateString(20)}T23:59:59.999Z`),
    isActive: true,
  }));

  const updateCalls = [];
  t.mock.method(Coupon, "findByIdAndUpdate", async (_id, updateDoc) => {
    updateCalls.push(updateDoc);
    return { _id: couponId, ...updateDoc.$set };
  });

  const res = createMockRes();
  await updateCoupon(
    {
      params: { id: couponId },
      body: {
        discountType: "flat",
        value: 1500,
        maxDiscount: 3000,
      },
    },
    res
  );

  assert.equal(res.statusCode, 200);
  assert.equal(updateCalls[0].$set.maxDiscount, null);
});

test("couponController updateCoupon allows editing an inactive expired coupon when expiry is unchanged", async (t) => {
  const couponId = "65f1a2b3c4d5e6f7a8b9c0d1";
  const pastExpiry = new Date("2025-01-15T23:59:59.999Z");

  t.mock.method(Coupon, "findById", async () => ({
    _id: couponId,
    code: "WINTER2025",
    description: "Old winter discount",
    discountType: "flat",
    value: 500,
    minOrderAmount: 5000,
    maxDiscount: null,
    usageLimit: null,
    usageCount: 0,
    perUserLimit: 1,
    expiresAt: pastExpiry,
    isActive: false,
  }));

  t.mock.method(Coupon, "findByIdAndUpdate", async (_id, updateDoc) => ({
    _id: couponId,
    ...updateDoc.$set,
  }));

  const res = createMockRes();
  await updateCoupon(
    {
      params: { id: couponId },
      body: {
        description: "Archived winter promo",
        expiresAt: "2025-01-15",
        isActive: false,
      },
    },
    res
  );

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.coupon.description, "Archived winter promo");
});

test("buildAnalyticsSummaryPrompt formats aggregated store metrics without PII", () => {
  const promptText = geminiService.buildAnalyticsSummaryPrompt(
    {
      summary: {
        totalOrders: 12,
        activeOrders: 10,
        cancelledOrders: 2,
        paidRevenue: 245000,
        paidOrders: 7,
        pendingCodAmount: 42000,
        pendingOrders: 3,
      },
      paymentBreakdown: {
        cod: { orders: 5, paidRevenue: 60000, pendingRevenue: 42000 },
        razorpay: { orders: 5, paidRevenue: 185000, pendingRevenue: 0 },
      },
      statusBreakdown: { DELIVERED: 6, CONFIRMED: 4, CANCELLED: 2 },
      bestSelling: [{ name: "Daikin 1.5 Ton 5 Star AC", units: 4 }],
      categorySales: [
        { name: "Air Conditioners", value: 180000 },
        { category: "Refrigerators", paidRevenue: 65000 },
      ],
    },
    "90d"
  );

  assert.ok(promptText.includes("Time Period: Last 90 days"));
  assert.ok(promptText.includes("Paid Revenue: INR 245000"));
  assert.ok(promptText.includes("Pending COD Collection: INR 42000"));
  assert.ok(promptText.includes("Daikin 1.5 Ton 5 Star AC (4 units)"));
  assert.ok(promptText.includes("Air Conditioners: INR 180000"));
  assert.ok(promptText.includes("Refrigerators: INR 65000"));
});

test("POST /api/ai/admin/analytics-summary enforces admin role and returns Gemini summary", async (t) => {
  process.env.JWT_SECRET = process.env.JWT_SECRET || "test_jwt_secret";

  const adminToken = jwt.sign(
    { id: "admin-1", role: "admin", tokenVersion: 0 },
    process.env.JWT_SECRET
  );
  const customerToken = jwt.sign(
    { id: "cust-1", role: "customer", tokenVersion: 0 },
    process.env.JWT_SECRET
  );

  t.mock.method(User, "findById", (id) => ({
    select() {
      return {
        async lean() {
          if (id === "admin-1") {
            return {
              _id: "admin-1",
              name: "Admin User",
              role: "admin",
              isActive: true,
              tokenVersion: 0,
            };
          }
          return {
            _id: "cust-1",
            name: "Customer User",
            role: "customer",
            isActive: true,
            tokenVersion: 0,
          };
        },
      };
    },
  }));

  t.mock.method(geminiService.ai.models, "generateContent", async () => ({
    text: "- **Revenue & Payment Mix**: Paid revenue is ₹2,45,000.",
  }));

  const app = express();
  app.use(express.json());
  app.use("/api/ai", aiRoutes);

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = server.address().port;
  const endpoint = `http://127.0.0.1:${port}/api/ai/admin/analytics-summary`;

  try {
    // 1. Unauthenticated caller -> 401
    const unauthRes = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ analytics: {}, range: "30d" }),
    });
    assert.equal(unauthRes.status, 401);

    // 2. Customer caller -> 403
    const custRes = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${customerToken}`,
      },
      body: JSON.stringify({ analytics: {}, range: "30d" }),
    });
    assert.equal(custRes.status, 403);

    // 3. Invalid analytics body -> 400
    const badBodyRes = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ analytics: null, range: "30d" }),
    });
    assert.equal(badBodyRes.status, 400);

    // 4. Valid admin request -> 200
    const okRes = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        analytics: {
          summary: { paidRevenue: 245000, activeOrders: 10 },
        },
        range: "90d",
      }),
    });
    assert.equal(okRes.status, 200);
    const okData = await okRes.json();
    assert.equal(okData.success, true);
    assert.equal(okData.range, "90d");
    assert.ok(okData.summary.includes("₹2,45,000"));
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("getAvailableCoupons filters out exhausted coupons and marks subtotal eligibility", async (t) => {
  const futureDate = new Date(Date.now() + 86400000);
  t.mock.method(Coupon, "find", () => ({
    select() {
      return this;
    },
    sort() {
      return this;
    },
    async lean() {
      return [
        {
          _id: "c1",
          code: "WELCOME2000",
          description: "Flat ₹2,000 off orders ₹25,000+",
          discountType: "flat",
          value: 2000,
          minOrderAmount: 25000,
          maxDiscount: null,
          expiresAt: futureDate,
          usageLimit: null,
          usageCount: 1,
          perUserLimit: 1,
        },
        {
          _id: "c2",
          code: "MAXEDOUT",
          description: "Used globally",
          discountType: "flat",
          value: 500,
          minOrderAmount: 5000,
          maxDiscount: null,
          expiresAt: futureDate,
          usageLimit: 1,
          usageCount: 1,
          perUserLimit: 1,
        },
        {
          _id: "c3",
          code: "USEDONCE",
          description: "Already redeemed by user",
          discountType: "percent",
          value: 10,
          minOrderAmount: 1000,
          maxDiscount: 1500,
          expiresAt: futureDate,
          usageLimit: null,
          usageCount: 1,
          perUserLimit: 1,
        },
      ];
    },
  }));

  t.mock.method(CouponRedemption, "find", () => ({
    select() {
      return this;
    },
    async lean() {
      return [{ coupon: "c3" }];
    },
  }));

  t.mock.method(Cart, "findOne", () => ({
    populate() {
      return this;
    },
    async lean() {
      return {
        items: [{ product: { price: 28990, isActive: true }, quantity: 1 }],
      };
    },
  }));

  const req = { user: { _id: "u1" } };
  const res = createMockRes();
  await getAvailableCoupons(req, res);

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.totalCoupons, 1);
  assert.equal(res.body.coupons[0].code, "WELCOME2000");
  assert.equal(res.body.coupons[0].isEligible, true);
  assert.equal(res.body.coupons[0].alreadyUsed, false);
  assert.equal(res.body.coupons[0].estimatedSavings, 2000);
  assert.equal(res.body.usedCoupons.length, 1);
  assert.equal(res.body.usedCoupons[0].code, "USEDONCE");
  assert.equal(res.body.usedCoupons[0].alreadyUsed, true);
  assert.equal(res.body.usedCoupons[0].isEligible, false);
});
