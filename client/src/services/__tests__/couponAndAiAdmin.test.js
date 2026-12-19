import test from "node:test";
import assert from "node:assert/strict";
import api from "../api.js";
import { getAdminAnalyticsSummary } from "../aiService.js";
import { getAvailableCoupons } from "../couponService.js";
import {
  buildCouponSchema,
  getTodayDateInputValue,
} from "../../utils/validators.js";

test("buildCouponSchema validates flat/percent rules, readable errors, and future expiry", () => {
  const createSchema = buildCouponSchema({ requireFutureExpiry: true });
  const editSchema = buildCouponSchema({ requireFutureExpiry: false });

  // Valid flat coupon transforms lowercase code cleanly
  const flatResult = createSchema.safeParse({
    code: " nivaas1000 ",
    description: "Flat ₹1,000 off above ₹10,000",
    discountType: "flat",
    value: "1000",
    minOrderAmount: "10000",
    maxDiscount: null,
    usageLimit: "",
    perUserLimit: "1",
    expiresAt: getTodayDateInputValue(),
    isActive: true,
  });
  assert.equal(flatResult.success, true);
  assert.equal(flatResult.data.code, "NIVAAS1000");
  assert.equal(flatResult.data.usageLimit, null);

  // Percentage discount over 100% is rejected client-side
  const badPercent = createSchema.safeParse({
    code: "FESTIVE",
    description: "Invalid percentage coupon",
    discountType: "percent",
    value: "120",
    minOrderAmount: "5000",
    maxDiscount: "2000",
    usageLimit: "50",
    perUserLimit: "1",
    expiresAt: getTodayDateInputValue(),
    isActive: true,
  });
  assert.equal(badPercent.success, false);
  assert.ok(
    badPercent.error.issues.some((issue) =>
      issue.message.includes("cannot exceed 100%")
    )
  );

  // Empty numeric discount shows readable message rather than NaN error
  const emptyValue = createSchema.safeParse({
    code: "TEST100",
    description: "Missing numeric value",
    discountType: "flat",
    value: "",
    minOrderAmount: "0",
    perUserLimit: "1",
    expiresAt: getTodayDateInputValue(),
    isActive: true,
  });
  assert.equal(emptyValue.success, false);
  assert.equal(
    emptyValue.error.issues[0].message,
    "Enter a valid discount amount"
  );

  // Past expiry date rejected on creation, permitted on edit
  const pastPayload = {
    code: "OLD500",
    description: "Past expiry check",
    discountType: "flat",
    value: "500",
    minOrderAmount: "5000",
    perUserLimit: "1",
    expiresAt: "2020-01-01",
    isActive: false,
  };
  assert.equal(createSchema.safeParse(pastPayload).success, false);
  assert.equal(editSchema.safeParse(pastPayload).success, true);
});

test("getAdminAnalyticsSummary sends aggregated analytics payload and range", async (t) => {
  let capturedUrl = null;
  let capturedBody = null;

  t.mock.method(api, "post", async (url, body) => {
    capturedUrl = url;
    capturedBody = body;
    return {
      data: {
        success: true,
        range: body.range,
        summary: "- **Revenue & Payment Mix**: Paid revenue ₹1,25,000.",
      },
    };
  });

  const sampleAnalytics = {
    summary: { paidRevenue: 125000, activeOrders: 5 },
    bestSelling: [{ name: "Split AC", units: 3 }],
  };

  const result = await getAdminAnalyticsSummary(sampleAnalytics, "90d");
  assert.equal(capturedUrl, "/ai/admin/analytics-summary");
  assert.deepEqual(capturedBody, {
    analytics: sampleAnalytics,
    range: "90d",
  });
  assert.equal(result.success, true);
  assert.ok(result.summary.includes("₹1,25,000"));
});

test("getAvailableCoupons fetches /coupons/available, merges usedCoupons, and safely falls back on error", async (t) => {
  t.mock.method(api, "get", async (url) => {
    assert.equal(url, "/coupons/available");
    return {
      data: {
        coupons: [{ code: "WELCOME2000", value: 2000 }],
        usedCoupons: [{ code: "USED1000", value: 1000 }],
      },
    };
  });

  const coupons = await getAvailableCoupons();
  assert.equal(coupons.length, 2);
  assert.equal(coupons[0].code, "WELCOME2000");
  assert.equal(coupons[1].code, "USED1000");
  assert.equal(coupons[1].alreadyUsed, true);

  t.mock.restoreAll();
  t.mock.method(api, "get", async () => {
    throw new Error("Network down");
  });

  const fallback = await getAvailableCoupons();
  assert.deepEqual(fallback, []);
});
