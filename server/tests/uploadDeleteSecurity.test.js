const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const http = require("http");

const SERVER_DIR = path.resolve(__dirname, "..");
require("dotenv").config({ path: path.join(SERVER_DIR, ".env") });

const express = require("express");
const cookieParser = require("cookie-parser");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const cloudinaryService = require("../services/cloudinaryService");
const { validateCloudinaryPublicId } = cloudinaryService;
const uploadRoutes = require("../routes/uploadRoutes");
const User = require("../models/User");
const Category = require("../models/Category");
const Product = require("../models/Product");

// ---------------------------------------------------------------------------
// 1. UNIT TESTS: validateCloudinaryPublicId
// ---------------------------------------------------------------------------
test("validateCloudinaryPublicId accepts valid Nivaas product, category, and legacy paths", () => {
  for (const id of [
    "nivaas/products/hero_1",
    "nivaas/products/air-conditioners/daikin-mtkm50u/hero_1",
    "nivaas/categories/refrigerators/category-visual",
    "online-home-appliances/products/abc123",
  ]) {
    const res = validateCloudinaryPublicId(id);
    assert.equal(res.ok, true, `Expected valid for ${id}: ${res.message}`);
    assert.equal(res.publicId, id);
  }
});

test("validateCloudinaryPublicId rejects arbitrary, traversal, malformed, and URL values", () => {
  for (const bad of [
    "",
    "   ",
    null,
    12345,
    "shopping",
    "sample",
    "other-project/products/abc",
    "nivaas/temp/item1",
    "nivaas/products",
    "nivaas/products/",
    "online-home-appliances/root_only",
    "/nivaas/products/cat/img",
    "nivaas/products/cat/img/",
    "nivaas/products/../categories/evil",
    "nivaas/products/./cat/img",
    "nivaas\\products\\cat\\img",
    "nivaas/products/cat//img",
    "nivaas/products/cat/img?v=1",
    "nivaas/products/cat/img with space",
    "https://res.cloudinary.com/demo/image/upload/nivaas/products/a/b",
  ]) {
    const res = validateCloudinaryPublicId(bad);
    assert.equal(res.ok, false, `Expected rejection for ${String(bad)}`);
  }
});

// ---------------------------------------------------------------------------
// 2. ROUTE + CONTROLLER SECURITY & REFERENCE PROTECTION TESTS (NO CLOUDINARY DELETE)
// ---------------------------------------------------------------------------
test("DELETE /api/uploads/products enforces admin auth, folder prefix, and DB reference safety", async (t) => {
  const runId = Date.now();
  const cleanup = { users: [], categories: [], products: [] };

  const destroyCalls = [];
  t.mock.method(cloudinaryService, "destroyFromCloudinary", async (id) => {
    destroyCalls.push(id);
    return { result: "ok" };
  });

  await mongoose.connect(process.env.MONGO_URI);

  const app = express();
  app.use(cookieParser());
  app.use(express.json());
  app.use("/api/uploads", uploadRoutes);

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api/uploads/products`;

  try {
    const passHash = await bcrypt.hash("UploadSec#123", 10);
    const admin = await User.create({
      name: `Upload Admin ${runId}`,
      email: `up_adm_${runId}@example.com`,
      password: passHash,
      role: "admin",
      isActive: true,
    });
    const customer = await User.create({
      name: `Upload Customer ${runId}`,
      email: `up_cust_${runId}@example.com`,
      password: passHash,
      role: "customer",
      isActive: true,
    });
    cleanup.users.push(admin._id, customer._id);

    const signCookie = (user) => {
      const token = jwt.sign(
        { id: user._id, role: user.role, tokenVersion: 0 },
        process.env.JWT_SECRET,
        { expiresIn: "1h" }
      );
      return `nivaas_token=${token}`;
    };

    const adminCookie = signCookie(admin);
    const custCookie = signCookie(customer);

    const sharedCatPublicId = `nivaas/categories/qa-sec-${runId}/visual`;
    const sharedProdPublicId = `nivaas/products/qa-sec-${runId}/shared-img`;

    const cat = await Category.create({
      name: `QA Upload Cat ${runId}`,
      slug: `qa-upload-cat-${runId}`,
      image: { url: "https://example.com/cat.jpg", publicId: sharedCatPublicId },
      isActive: true,
    });
    const prod = await Product.create({
      name: `QA Upload Product ${runId}`,
      slug: `qa-upload-prod-${runId}`,
      brand: "QABrand",
      category: cat._id,
      description: "Test product for image reference guard",
      price: 1000,
      originalPrice: 1200,
      stockQuantity: 3,
      images: [
        { url: "https://example.com/prod.jpg", publicId: sharedProdPublicId },
      ],
    });
    cleanup.categories.push(cat._id);
    cleanup.products.push(prod._id);

    const callDelete = async (publicId, cookie) => {
      const headers = { "Content-Type": "application/json" };
      if (cookie) headers.Cookie = cookie;
      const res = await fetch(baseUrl, {
        method: "DELETE",
        headers,
        body: JSON.stringify(publicId === undefined ? {} : { publicId }),
      });
      return { status: res.status, data: await res.json() };
    };

    // 1. Unauthorized & non-admin requests blocked
    const unauth = await callDelete(`nivaas/products/qa-sec-${runId}/unused`);
    assert.equal(unauth.status, 401);

    const nonAdmin = await callDelete(`nivaas/products/qa-sec-${runId}/unused`, custCookie);
    assert.equal(nonAdmin.status, 403);

    // 2. Arbitrary & malformed publicIds rejected without calling Cloudinary
    const arb = await callDelete("shopping", adminCookie);
    assert.equal(arb.status, 400);

    const traversal = await callDelete("nivaas/products/../secrets/img", adminCookie);
    assert.equal(traversal.status, 400);

    const missing = await callDelete("", adminCookie);
    assert.equal(missing.status, 400);

    assert.equal(destroyCalls.length, 0);

    // 3. Shared Product & Category image reference protection (409)
    const refProd = await callDelete(sharedProdPublicId, adminCookie);
    assert.equal(refProd.status, 409);

    const refCat = await callDelete(sharedCatPublicId, adminCookie);
    assert.equal(refCat.status, 409);
    assert.equal(destroyCalls.length, 0);

    // 4. Valid unreferenced Nivaas product & category image deletions succeed (via mock)
    const validProdId = `nivaas/products/qa-sec-${runId}/orphan_1`;
    const delProd = await callDelete(validProdId, adminCookie);
    assert.equal(delProd.status, 200);

    const validCatId = `nivaas/categories/qa-sec-${runId}/orphan_cat`;
    const delCat = await callDelete(validCatId, adminCookie);
    assert.equal(delCat.status, 200);

    assert.deepEqual(destroyCalls, [validProdId, validCatId]);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    if (cleanup.products.length) {
      await Product.deleteMany({ _id: { $in: cleanup.products } });
    }
    if (cleanup.categories.length) {
      await Category.deleteMany({ _id: { $in: cleanup.categories } });
    }
    if (cleanup.users.length) {
      await User.deleteMany({ _id: { $in: cleanup.users } });
    }
    if (mongoose.connection.readyState === 1) {
      await mongoose.disconnect();
    }
  }
});
