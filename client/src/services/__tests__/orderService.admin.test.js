import test from "node:test";
import assert from "node:assert/strict";
import api from "../api.js";
import { getAdminAnalytics, getAllOrders } from "../orderService.js";

test("getAllOrders forwards server pagination and filter query parameters", async (t) => {
  let capturedUrl = null;
  let capturedConfig = null;

  t.mock.method(api, "get", async (url, config) => {
    capturedUrl = url;
    capturedConfig = config;
    return {
      data: {
        totalOrders: 32,
        currentPage: 2,
        totalPages: 3,
        limit: 15,
        orders: [
          {
            _id: "ord-1",
            orderNumber: "ORD-1001",
            user: { _id: "u-1", name: "Asha", email: "asha@example.com" },
            orderStatus: "OUT_FOR_DELIVERY",
            paymentMethod: "COD",
            paymentStatus: "PENDING",
            totalAmount: 4200,
          },
        ],
      },
    };
  });

  const result = await getAllOrders({
    page: 2,
    limit: 15,
    search: "ORD-1001",
    status: "out_for_delivery",
    paymentStatus: "pending",
    dateFrom: "2026-12-01",
    dateTo: "2026-12-10",
  });

  assert.equal(capturedUrl, "/orders/admin/all");
  assert.deepEqual(capturedConfig?.params, {
    page: 2,
    limit: 15,
    search: "ORD-1001",
    status: "OUT_FOR_DELIVERY",
    paymentStatus: "PENDING",
    dateFrom: "2026-12-01",
    dateTo: "2026-12-10",
  });
  assert.equal(result.totalOrders, 32);
  assert.equal(result.currentPage, 2);
  assert.equal(result.totalPages, 3);
  assert.equal(result.orders.length, 1);
  assert.equal(result.orders[0].orderStatus, "out_for_delivery");
});

test("getAllOrders omits 'all' filter values cleanly", async (t) => {
  let capturedParams = null;
  t.mock.method(api, "get", async (_url, config) => {
    capturedParams = config?.params;
    return { data: { totalOrders: 0, currentPage: 1, totalPages: 1, orders: [] } };
  });

  const result = await getAllOrders({
    page: 1,
    limit: 15,
    status: "all",
    paymentStatus: "all",
  });

  assert.deepEqual(capturedParams, { page: 1, limit: 15 });
  assert.equal(result.totalOrders, 0);
  assert.equal(result.orders.length, 0);
});

test("getAdminAnalytics requests analytics endpoint and normalizes recentOrders", async (t) => {
  let capturedUrl = null;
  let capturedConfig = null;

  t.mock.method(api, "get", async (url, config) => {
    capturedUrl = url;
    capturedConfig = config;
    return {
      data: {
        range: "180d",
        overview: {
          paidRevenue: 15000,
          totalOrders: 6,
          pendingOrders: 1,
          totalCustomers: 4,
          totalProducts: 120,
        },
        series: [{ label: "Dec", revenue: 15000, orders: 6 }],
        mostReviewedProducts: [
          { _id: "p-105", name: "Top Reviewed AC", reviewCount: 42, price: 32000 },
        ],
        recentOrders: [
          {
            _id: "ord-9",
            orderNumber: "ORD-9",
            user: { name: "Rohan", email: "rohan@example.com" },
            orderStatus: "CONFIRMED",
            paymentMethod: "RAZORPAY",
            paymentStatus: "PAID",
            totalAmount: 5500,
          },
        ],
        recentCustomers: [{ _id: "c-1", name: "Rohan", ordersCount: 1 }],
      },
    };
  });

  const analytics = await getAdminAnalytics("180d");
  assert.equal(capturedUrl, "/orders/admin/analytics");
  assert.deepEqual(capturedConfig?.params, { range: "180d" });
  assert.equal(analytics.overview.totalProducts, 120);
  assert.equal(analytics.mostReviewedProducts[0].reviewCount, 42);
  assert.equal(analytics.recentOrders[0].orderStatus, "confirmed");
  assert.equal(analytics.recentOrders[0].customerName, "Rohan");
});
