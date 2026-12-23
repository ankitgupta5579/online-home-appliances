const test = require("node:test");
const assert = require("node:assert/strict");
const {
  INDIAN_PHONE_REGEX,
  normalizeIndianPhone,
} = require("../utils/phone");

test("normalizeIndianPhone strips +91, 0 prefixes, spaces and non-digits without losing valid 91-prefixed 10-digit numbers", () => {
  assert.equal(normalizeIndianPhone("+91 98201 45101"), "9820145101");
  assert.equal(normalizeIndianPhone("09820145101"), "9820145101");
  assert.equal(normalizeIndianPhone("0091-9820145101"), "9820145101");
  assert.equal(normalizeIndianPhone("98ab20145101"), "9820145101");
  assert.equal(normalizeIndianPhone("9123456789"), "9123456789");
  assert.equal(INDIAN_PHONE_REGEX.test("9123456789"), true);
  assert.equal(INDIAN_PHONE_REGEX.test(normalizeIndianPhone("+91 98201 45101")), true);
  assert.equal(INDIAN_PHONE_REGEX.test(normalizeIndianPhone("1234567890")), false);
});
