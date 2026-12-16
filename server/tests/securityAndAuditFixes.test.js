const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const express = require("express");
const http = require("node:http");

process.env.RAZORPAY_KEY_ID = process.env.RAZORPAY_KEY_ID || "rzp_test_dummy";
process.env.RAZORPAY_KEY_SECRET =
  process.env.RAZORPAY_KEY_SECRET || "rzp_test_secret_dummy";

const { createRateLimiter } = require("../middleware/rateLimitMiddleware");
const User = require("../models/User");
const Order = require("../models/Order");
const WebhookEvent = require("../models/WebhookEvent");
const { getAllCustomers } = require("../controllers/userController");
const { handleRazorpayWebhook } = require("../controllers/webhookController");
const Product = require("../models/Product");
const geminiService = require("../services/geminiService");
const { chatWithAI } = require("../controllers/aiController");
const {
  verifyCsrf,
  TOKEN_COOKIE_NAME,
  CSRF_COOKIE_NAME,
} = require("../middleware/csrfMiddleware");

const startServer = (app) =>
  new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });

test("createRateLimiter buckets parameterized :token routes together per IP", async () => {
  const app = express();
  const limiter = createRateLimiter({ windowMs: 60_000, max: 2 });
  app.get("/api/auth/reset-password/:token", limiter, (_req, res) =>
    res.json({ ok: true })
  );

  const { server, baseUrl } = await startServer(app);
  try {
    const r1 = await fetch(`${baseUrl}/api/auth/reset-password/token-aaa`);
    const r2 = await fetch(`${baseUrl}/api/auth/reset-password/token-bbb`);
    const r3 = await fetch(`${baseUrl}/api/auth/reset-password/token-ccc`);

    assert.equal(r1.status, 200);
    assert.equal(r2.status, 200);
    assert.equal(r3.status, 429);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("getAllCustomers excludes resetPasswordToken and resetPasswordExpires in aggregation $project", async (t) => {
  let capturedPipeline = null;
  t.mock.method(User, "aggregate", async (pipeline) => {
    capturedPipeline = pipeline;
    return [{ _id: "u1", name: "Ankit", email: "ankit@example.com", ordersCount: 1, totalSpent: 5000 }];
  });

  const req = {};
  let jsonPayload = null;
  const res = {
    statusCode: 200,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      jsonPayload = data;
      return this;
    },
  };

  await getAllCustomers(req, res);
  assert.equal(res.statusCode, 200);
  assert.ok(Array.isArray(jsonPayload));

  const projectStage = capturedPipeline.find((stage) => stage.$project)?.$project;
  assert.ok(projectStage);
  assert.equal(projectStage.password, 0);
  assert.equal(projectStage.resetPasswordToken, 0);
  assert.equal(projectStage.resetPasswordExpires, 0);
});

test("handleRazorpayWebhook marks refund.processed as REFUNDED and keeps payment.failed retryable", async (t) => {
  const prevSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  process.env.RAZORPAY_WEBHOOK_SECRET = "test_webhook_secret";

  const updates = [];
  t.mock.method(WebhookEvent, "findOne", async () => null);
  t.mock.method(WebhookEvent, "create", async () => ({ _id: "evt1" }));
  t.mock.method(Order, "findOneAndUpdate", async (query, update) => {
    updates.push({ query, update });
    return { _id: "ord1" };
  });

  const app = express();
  app.post(
    "/webhook",
    express.raw({ type: "application/json" }),
    handleRazorpayWebhook
  );

  const { server, baseUrl } = await startServer(app);
  try {
    const sendSignedWebhook = async (eventId, payloadObj) => {
      const rawBody = Buffer.from(JSON.stringify(payloadObj));
      const signature = crypto
        .createHmac("sha256", process.env.RAZORPAY_WEBHOOK_SECRET)
        .update(rawBody)
        .digest("hex");
      const res = await fetch(`${baseUrl}/webhook`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-razorpay-signature": signature,
          "x-razorpay-event-id": eventId,
        },
        body: rawBody,
      });
      return { status: res.status, data: await res.json() };
    };

    const failRes = await sendSignedWebhook("evt_fail_1", {
      event: "payment.failed",
      payload: { payment: { entity: { id: "pay_1", order_id: "order_rzp_1" } } },
    });
    assert.equal(failRes.status, 200);
    assert.equal(updates.length, 0);

    const refundRes = await sendSignedWebhook("evt_ref_1", {
      event: "refund.processed",
      payload: {
        refund: { entity: { id: "rfnd_123", payment_id: "pay_1" } },
      },
    });
    assert.equal(refundRes.status, 200);
    assert.equal(updates.length, 1);
    assert.deepEqual(updates[0].update.$set, {
      refundStatus: "PROCESSED",
      refundId: "rfnd_123",
      paymentStatus: "REFUNDED",
    });
  } finally {
    process.env.RAZORPAY_WEBHOOK_SECRET = prevSecret;
    await new Promise((resolve) => server.close(resolve));
  }
});

test("geminiService and chatWithAI reject empty model replies safely with 502", async (t) => {
  t.mock.method(Product, "find", () => ({
    select() {
      return this;
    },
    populate() {
      return this;
    },
    limit() {
      return this;
    },
    async lean() {
      return [];
    },
  }));
  t.mock.method(geminiService.ai.models, "generateContent", async () => ({
    text: "   ",
  }));

  const req = { body: { message: "Compare refrigerators", history: [] } };
  let statusCode = 200;
  let body = null;
  const res = {
    status(code) {
      statusCode = code;
      return this;
    },
    json(data) {
      body = data;
      return this;
    },
  };

  await chatWithAI(req, res);
  assert.equal(statusCode, 502);
  assert.equal(body.success, false);
  assert.ok(body.message);
});

test("verifyCsrf allows pre-auth login/register/google without CSRF header while protecting session mutations", () => {
  const runCsrf = (url) => {
    let statusCode = 200;
    let payload = null;
    let calledNext = false;

    const req = {
      method: "POST",
      originalUrl: url,
      cookies: {
        [TOKEN_COOKIE_NAME]: "stale-or-active-jwt",
        [CSRF_COOKIE_NAME]: "abc123",
      },
      headers: {},
    };
    const res = {
      status(code) {
        statusCode = code;
        return this;
      },
      json(body) {
        payload = body;
        return this;
      },
    };

    verifyCsrf(req, res, () => {
      calledNext = true;
    });

    return { statusCode, payload, calledNext };
  };

  for (const exemptUrl of [
    "/api/auth/login",
    "/api/auth/register",
    "/api/auth/google",
    "/api/auth/forgot-password",
    "/api/auth/reset-password/token123",
  ]) {
    const out = runCsrf(exemptUrl);
    assert.equal(out.calledNext, true, `Expected ${exemptUrl} to pass CSRF bootstrap`);
  }

  for (const protectedUrl of ["/api/cart", "/api/auth/logout", "/api/orders"]) {
    const out = runCsrf(protectedUrl);
    assert.equal(out.calledNext, false);
    assert.equal(out.statusCode, 403);
    assert.equal(out.payload.message, "Invalid or missing CSRF token.");
  }
});
