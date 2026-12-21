import test from "node:test";
import assert from "node:assert/strict";
import {
  USE_MOCK,
  getStorefrontErrorMessage,
  mockRequest,
  resolveMockMode,
  shouldRetryColdStartGet,
} from "../api.js";

test("Development + VITE_USE_MOCK=true enables mock mode", () => {
  assert.equal(
    resolveMockMode({
      DEV: true,
      PROD: false,
      MODE: "development",
      VITE_USE_MOCK: "true",
    }),
    true
  );
});

test("Development + VITE_USE_MOCK=false disables mock mode", () => {
  assert.equal(
    resolveMockMode({
      DEV: true,
      PROD: false,
      MODE: "development",
      VITE_USE_MOCK: "false",
    }),
    false
  );
});

test("Development + missing VITE_USE_MOCK defaults to false", () => {
  assert.equal(
    resolveMockMode({
      DEV: true,
      PROD: false,
      MODE: "development",
    }),
    false
  );
});

test("Production + VITE_USE_MOCK=true disables mock mode", () => {
  assert.equal(
    resolveMockMode({
      DEV: false,
      PROD: true,
      MODE: "production",
      VITE_USE_MOCK: "true",
    }),
    false
  );
});

test("Production + missing VITE_USE_MOCK disables mock mode", () => {
  assert.equal(
    resolveMockMode({
      DEV: false,
      PROD: true,
      MODE: "production",
    }),
    false
  );
});

test("Ambiguous PROD=true with DEV=true still disables mock mode", () => {
  assert.equal(
    resolveMockMode({
      DEV: true,
      PROD: true,
      MODE: "production",
      VITE_USE_MOCK: "true",
    }),
    false
  );
});

test("Undefined env defaults USE_MOCK to false and blocks mockRequest", async () => {
  assert.equal(resolveMockMode(undefined), false);
  assert.equal(USE_MOCK, false);
  await assert.rejects(
    () => mockRequest(() => ({ paymentStatus: "paid" })),
    /Mock mode is disabled/
  );
});

test("shouldRetryColdStartGet retries transient GET network/502 errors up to 2 times only", () => {
  assert.equal(
    shouldRetryColdStartGet({
      config: { method: "get", url: "/products" },
      message: "Network Error",
    }),
    true
  );
  assert.equal(
    shouldRetryColdStartGet({
      config: { method: "get", url: "/categories", _retryCount: 1 },
      response: { status: 503 },
    }),
    true
  );
  assert.equal(
    shouldRetryColdStartGet({
      config: { method: "get", url: "/categories", _retryCount: 2 },
      response: { status: 503 },
    }),
    false
  );
  assert.equal(
    shouldRetryColdStartGet({
      config: { method: "post", url: "/orders" },
      message: "Network Error",
    }),
    false
  );
  assert.equal(
    shouldRetryColdStartGet({
      config: { method: "get", url: "/users/profile" },
      response: { status: 401 },
    }),
    false
  );
  assert.equal(
    shouldRetryColdStartGet({
      config: { method: "get", url: "/health" },
      message: "Network Error",
    }),
    false
  );
  assert.equal(
    shouldRetryColdStartGet({
      config: { method: "get", url: "/products", _retryCount: 1 },
      code: "ECONNABORTED",
      message: "timeout of 35000ms exceeded",
    }),
    false
  );
});

test("getStorefrontErrorMessage replaces raw network/timeout text with wake-up guidance", () => {
  assert.match(
    getStorefrontErrorMessage({ message: "Network Error" }, "Fallback"),
    /waking up or temporarily unavailable/i
  );
  assert.match(
    getStorefrontErrorMessage(
      { code: "ECONNABORTED", message: "timeout of 35000ms exceeded" },
      "Fallback"
    ),
    /waking up or temporarily unavailable/i
  );
  assert.equal(
    getStorefrontErrorMessage(
      { response: { data: { message: "Product not found." } } },
      "Fallback"
    ),
    "Product not found."
  );
});
