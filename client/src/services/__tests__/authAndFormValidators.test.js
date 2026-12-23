import test from "node:test";
import assert from "node:assert/strict";
import {
  addressSchema,
  loginSchema,
  normalizeIndianPhone,
  profileSchema,
  registerSchema,
  resetPasswordSchema,
} from "../../utils/validators.js";

test("loginSchema rejects invalid email and missing password cleanly", () => {
  assert.equal(
    loginSchema.safeParse({ email: "not-an-email", password: "Password123" }).success,
    false
  );
  assert.equal(
    loginSchema.safeParse({ email: "user@example.com", password: "" }).success,
    false
  );
  assert.equal(
    loginSchema.safeParse({ email: " user@example.com ", password: "Password123" })
      .success,
    true
  );
});

test("registerSchema enforces Indian phone, non-whitespace password, and matching confirmation", () => {
  const valid = registerSchema.safeParse({
    name: "Ankit Gupta",
    email: "ankit@example.com",
    phone: "9876543210",
    password: "Password123",
    confirmPassword: "Password123",
  });
  assert.equal(valid.success, true);

  const badPhone = registerSchema.safeParse({
    name: "Ankit Gupta",
    email: "ankit@example.com",
    phone: "1234567890",
    password: "Password123",
    confirmPassword: "Password123",
  });
  assert.equal(badPhone.success, false);

  const prefixedPhone = registerSchema.safeParse({
    name: "Ankit Gupta",
    email: "ankit@example.com",
    phone: "+91 98201 45101",
    password: "Password123",
    confirmPassword: "Password123",
  });
  assert.equal(prefixedPhone.success, true);
  assert.equal(prefixedPhone.data.phone, "9820145101");

  const zeroPrefixedPhone = registerSchema.safeParse({
    name: "Ankit Gupta",
    email: "ankit@example.com",
    phone: "09820145101",
    password: "Password123",
    confirmPassword: "Password123",
  });
  assert.equal(zeroPrefixedPhone.success, true);
  assert.equal(zeroPrefixedPhone.data.phone, "9820145101");

  assert.equal(normalizeIndianPhone("9123456789"), "9123456789");
  assert.equal(normalizeIndianPhone("98ab20145101"), "9820145101");

  const spacePassword = registerSchema.safeParse({
    name: "Ankit Gupta",
    email: "ankit@example.com",
    phone: "9876543210",
    password: "        ",
    confirmPassword: "        ",
  });
  assert.equal(spacePassword.success, false);

  const mismatch = registerSchema.safeParse({
    name: "Ankit Gupta",
    email: "ankit@example.com",
    phone: "9876543210",
    password: "Password123",
    confirmPassword: "Password456",
  });
  assert.equal(mismatch.success, false);
});

test("profileSchema permits empty phone for Google accounts and validates 10-digit Indian phones", () => {
  assert.equal(
    profileSchema.safeParse({ name: "Ankit", phone: "" }).success,
    true
  );
  assert.equal(
    profileSchema.safeParse({ name: "Ankit", phone: "9820145101" }).success,
    true
  );
  assert.equal(
    profileSchema.safeParse({ name: "Ankit", phone: "12345" }).success,
    false
  );
});

test("resetPasswordSchema and addressSchema enforce password match and Indian PIN format", () => {
  assert.equal(
    resetPasswordSchema.safeParse({
      password: "NewPassword123",
      confirmPassword: "DifferentPassword",
    }).success,
    false
  );
  assert.equal(
    addressSchema.safeParse({
      label: "Home",
      fullName: "Ankit Gupta",
      phone: "9876543210",
      line1: "42 MG Road, Indiranagar",
      line2: "",
      city: "Bengaluru",
      state: "Karnataka",
      pincode: "060001", // invalid Indian PIN starting with 0
    }).success,
    false
  );
});
