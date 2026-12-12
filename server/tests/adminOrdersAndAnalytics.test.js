const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const { spawn } = require("child_process");

const SERVER_DIR = path.resolve(__dirname, "..");
require("dotenv").config({ path: path.join(SERVER_DIR, ".env") });

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const { buildAdminOrderFilter } = require("../controllers/orderController");
const User = require("../models/User");
const Category = require("../models/Category");
const Product = require("../models/Product");
const Order = require("../models/Order");

// ---------------------------------------------------------------------------
// 1. PURE UNIT TESTS: buildAdminOrderFilter
// ---------------------------------------------------------------------------
test("buildAdminOrderFilter applies defaults, status, paymentStatus, search and dates", () => {
  const { filter, page, limit } = buildAdminOrderFilter(
    {
      page: "2",
      limit: "15",
      status: "out_for_delivery",
      paymentStatus: "paid",
      search: "ORD-42+",
      dateFrom: "2026-12-01",
      dateTo: "2026-12-10",
    },
    ["u1"]
  );

  assert.equal(page, 2);
  assert.equal(limit, 15);
  assert.equal(filter.orderStatus, "OUT_FOR_DELIVERY");
  assert.equal(filter.paymentStatus, "PAID");
  assert.ok(filter.createdAt.$gte instanceof Date);
  assert.ok(filter.createdAt.$lte instanceof Date);
  assert.equal(filter.$or.length, 4);
  assert.ok(filter.$or[0].orderNumber.test("ORD-42+"));
  assert.deepEqual(filter.$or[3], { user: { $in: ["u1"] } });
});

test("buildAdminOrderFilter clamps limit to 100 and rejects invalid filters", () => {
  const capped = buildAdminOrderFilter({ page: "-5", limit: "500", status: "all", paymentStatus: "all" });
  assert.equal(capped.page, 1);
  assert.equal(capped.limit, 100);
  assert.equal(capped.filter.orderStatus, undefined);
  assert.equal(capped.filter.paymentStatus, undefined);

  assert.throws(
    () => buildAdminOrderFilter({ status: "INVALID_STATE" }),
    (err) => err.statusCode === 400
  );
  assert.throws(
    () => buildAdminOrderFilter({ paymentStatus: "MAGIC" }),
    (err) => err.statusCode === 400
  );
  assert.throws(
    () => buildAdminOrderFilter({ dateFrom: "not-a-date" }),
    (err) => err.statusCode === 400
  );
});

// ---------------------------------------------------------------------------
// 2. LIVE INTEGRATION TESTS: Admin pagination, filters, auth & full-catalog analytics
// ---------------------------------------------------------------------------
test("Admin orders pagination, filtering, authorization, and analytics API work end-to-end", async () => {
  const PORT = 5098;
  const BASE_URL = `http://127.0.0.1:${PORT}/api`;
  const runId = Date.now();

  const cleanupIds = {
    users: [],
    categories: [],
    products: [],
    orders: [],
  };

  let serverProc = null;

  const waitForServer = async () => {
    for (let i = 0; i < 40; i++) {
      try {
        const res = await fetch(`http://127.0.0.1:${PORT}/`);
        if (res.ok) return;
      } catch {}
      await new Promise((r) => setTimeout(r, 250));
    }
    throw new Error("Timed out waiting for test server on port 5098");
  };

  try {
    await mongoose.connect(process.env.MONGO_URI);

    serverProc = spawn("node", ["server.js"], {
      cwd: SERVER_DIR,
      env: { ...process.env, PORT: String(PORT), NODE_ENV: "development" },
      stdio: ["ignore", "pipe", "pipe"],
    });
    await waitForServer();

    const passHash = await bcrypt.hash("AdminDash#123", 10);
    const admin = await User.create({
      name: `Test Admin ${runId}`,
      email: `adm_opt_${runId}@example.com`,
      password: passHash,
      phone: "9876543200",
      role: "admin",
      isActive: true,
    });
    const customer = await User.create({
      name: `Searchable Buyer ${runId}`,
      email: `cust_opt_${runId}@example.com`,
      password: passHash,
      phone: "9876543201",
      role: "customer",
      isActive: true,
    });
    cleanupIds.users.push(admin._id, customer._id);

    const cat = await Category.create({
      name: `QA Opt Category ${runId}`,
      slug: `qa-opt-cat-${runId}`,
      description: "Temporary test category",
      isActive: true,
    });
    cleanupIds.categories.push(cat._id);

    const prod = await Product.create({
      name: `QA Ultra Reviewed Appliance ${runId}`,
      slug: `qa-ultra-reviewed-${runId}`,
      brand: "QABrand",
      category: cat._id,
      description: "Test product",
      price: 2000,
      originalPrice: 2500,
      stockQuantity: 10,
      numReviews: 9999,
      rating: 4.9,
      isActive: true,
    });
    cleanupIds.products.push(prod._id);

    const shipAddr = {
      fullName: `Searchable Buyer ${runId}`,
      phone: "9876543201",
      addressLine: "10 Test Street",
      city: "Hyderabad",
      state: "Telangana",
      postalCode: "500001",
      country: "India",
    };

    const makeOrder = (suffix, overrides) =>
      Order.create({
        orderNumber: `ORD-OPT-${runId}-${suffix}`,
        user: customer._id,
        items: [
          {
            product: prod._id,
            name: prod.name,
            brand: prod.brand,
            quantity: 1,
            price: 2000,
            lineTotal: 2000,
          },
        ],
        shippingAddress: shipAddr,
        subtotal: 2000,
        shippingFee: 0,
        discount: 0,
        totalAmount: 2000,
        paymentMethod: "COD",
        paymentStatus: "PENDING",
        orderStatus: "CONFIRMED",
        ...overrides,
      });

    const o1 = await makeOrder("1", { orderStatus: "CONFIRMED", paymentStatus: "PENDING" });
    const o2 = await makeOrder("2", { orderStatus: "DELIVERED", paymentStatus: "PAID", totalAmount: 3500 });
    const o3 = await makeOrder("3", { orderStatus: "CANCELLED", paymentStatus: "PENDING", totalAmount: 4000 });
    cleanupIds.orders.push(o1._id, o2._id, o3._id);

    const login = async (email) => {
      const res = await fetch(`${BASE_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password: "AdminDash#123" }),
      });
      assert.equal(res.status, 200);
      const cookies = res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
      return cookies;
    };

    const custCookies = await login(customer.email);
    const adminCookies = await login(admin.email);

    // 1. Authorization enforced on both endpoints
    const unauthAll = await fetch(`${BASE_URL}/orders/admin/all`);
    assert.equal(unauthAll.status, 401);

    const custAll = await fetch(`${BASE_URL}/orders/admin/all`, {
      headers: { Cookie: custCookies },
    });
    assert.equal(custAll.status, 403);

    const custAnalytics = await fetch(`${BASE_URL}/orders/admin/analytics`, {
      headers: { Cookie: custCookies },
    });
    assert.equal(custAnalytics.status, 403);

    // 2. Server-side search + pagination (page=1&limit=2, page=2&limit=2)
    const p1Res = await fetch(
      `${BASE_URL}/orders/admin/all?page=1&limit=2&search=${encodeURIComponent(`ORD-OPT-${runId}`)}`,
      { headers: { Cookie: adminCookies } }
    );
    assert.equal(p1Res.status, 200);
    const p1 = await p1Res.json();
    assert.equal(p1.totalOrders, 3);
    assert.equal(p1.totalPages, 2);
    assert.equal(p1.currentPage, 1);
    assert.equal(p1.limit, 2);
    assert.equal(p1.orders.length, 2);

    const p2Res = await fetch(
      `${BASE_URL}/orders/admin/all?page=2&limit=2&search=${encodeURIComponent(`ORD-OPT-${runId}`)}`,
      { headers: { Cookie: adminCookies } }
    );
    const p2 = await p2Res.json();
    assert.equal(p2.currentPage, 2);
    assert.equal(p2.orders.length, 1);

    // 3. Status & paymentStatus & customer name search filtering
    const filteredRes = await fetch(
      `${BASE_URL}/orders/admin/all?status=DELIVERED&paymentStatus=PAID&search=${encodeURIComponent(customer.name)}`,
      { headers: { Cookie: adminCookies } }
    );
    assert.equal(filteredRes.status, 200);
    const filtered = await filteredRes.json();
    assert.equal(filtered.totalOrders, 1);
    assert.equal(filtered.orders[0].orderNumber, o2.orderNumber);

    // 4. Analytics overview, series, recentOrders, recentCustomers, and global mostReviewedProducts
    const analyticsRes = await fetch(`${BASE_URL}/orders/admin/analytics?range=180d`, {
      headers: { Cookie: adminCookies },
    });
    assert.equal(analyticsRes.status, 200);
    const analytics = await analyticsRes.json();
    assert.ok(analytics.overview.totalOrders >= 3);
    assert.ok(analytics.overview.paidRevenue >= 3500);
    assert.ok(analytics.overview.totalProducts >= 1);
    assert.ok(analytics.overview.totalCustomers >= 1);
    assert.equal(analytics.series.length, 6);
    assert.equal(analytics.mostReviewedProducts[0]._id, String(prod._id));
    assert.equal(analytics.mostReviewedProducts[0].reviewCount, 9999);
    assert.ok(analytics.recentOrders.length <= 5 && analytics.recentOrders.length >= 1);
    assert.ok(analytics.recentCustomers.some((c) => c._id === String(customer._id) && c.ordersCount === 3));
  } finally {
    if (cleanupIds.orders.length) {
      await Order.deleteMany({ _id: { $in: cleanupIds.orders } });
    }
    if (cleanupIds.products.length) {
      await Product.deleteMany({ _id: { $in: cleanupIds.products } });
    }
    if (cleanupIds.categories.length) {
      await Category.deleteMany({ _id: { $in: cleanupIds.categories } });
    }
    if (cleanupIds.users.length) {
      await User.deleteMany({ _id: { $in: cleanupIds.users } });
    }
    if (serverProc && !serverProc.killed) {
      serverProc.kill();
    }
    if (mongoose.connection.readyState === 1) {
      await mongoose.disconnect();
    }
  }
});
