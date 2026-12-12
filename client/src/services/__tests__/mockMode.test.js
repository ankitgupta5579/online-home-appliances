import test from "node:test";
import assert from "node:assert/strict";
import { USE_MOCK, mockRequest, resolveMockMode } from "../api.js";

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
