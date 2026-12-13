const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("http");
const path = require("path");
const express = require("express");
const cookieParser = require("cookie-parser");
const mongoose = require("mongoose");

const SERVER_DIR = path.resolve(__dirname, "..");
require("dotenv").config({ path: path.join(SERVER_DIR, ".env") });

const User = require("../models/User");
const firebaseAdmin = require("../config/firebaseAdmin");
const emailService = require("../services/emailService");

// Ensure fresh authController bindings pick up our emailService mock before requiring routes
delete require.cache[require.resolve("../controllers/authController")];
delete require.cache[require.resolve("../routes/authRoutes")];

const capturedResetEmails = [];
const originalSendPasswordResetEmail = emailService.sendPasswordResetEmail;
emailService.sendPasswordResetEmail = async (payload) => {
  capturedResetEmails.push(payload);
  return { sent: true, messageId: "mock-reset-email-id" };
};

const authRoutes = require("../routes/authRoutes");

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use("/api/auth", authRoutes);

test("Firebase Google Sign-In validation, user creation/linking, and Forgot/Reset password flow", async () => {
  const createdEmails = [];
  const originalVerify = firebaseAdmin.verifyFirebaseIdToken;
  let server = null;

  try {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(process.env.MONGO_URI);
    }

    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const { port } = server.address();
    const baseUrl = `http://127.0.0.1:${port}/api/auth`;

    const postJson = async (endpoint, body) => {
      const res = await fetch(`${baseUrl}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      const setCookies =
        typeof res.headers.getSetCookie === "function"
          ? res.headers.getSetCookie()
          : [res.headers.get("set-cookie") || ""];
      return { status: res.status, data, setCookies };
    };

    // 1. Missing token -> 400
    const missingTokenRes = await postJson("/google", {});
    assert.equal(missingTokenRes.status, 400);
    assert.equal(missingTokenRes.data.message, "Google sign-in token is required");

    // 2. Unconfigured Firebase -> 503
    firebaseAdmin.verifyFirebaseIdToken = async () => {
      const err = new Error("Google Sign-In is not configured on the server yet.");
      err.statusCode = 503;
      throw err;
    };
    const unconfiguredRes = await postJson("/google", { idToken: "any-token" });
    assert.equal(unconfiguredRes.status, 503);

    // 3. Invalid Firebase token -> 401
    firebaseAdmin.verifyFirebaseIdToken = async () => {
      throw new Error("Firebase ID token has invalid signature");
    };
    const invalidTokenRes = await postJson("/google", { idToken: "bad-token" });
    assert.equal(invalidTokenRes.status, 401);
    assert.equal(invalidTokenRes.data.message, "Invalid or expired Google sign-in token");

    // 4. Unverified Google email -> 403
    firebaseAdmin.verifyFirebaseIdToken = async () => ({
      uid: `uid-unverified-${Date.now()}`,
      email: `unverified-${Date.now()}@example.com`,
      email_verified: false,
      name: "Unverified User",
    });
    const unverifiedRes = await postJson("/google", { idToken: "unverified-token" });
    assert.equal(unverifiedRes.status, 403);
    assert.equal(
      unverifiedRes.data.message,
      "Please verify your Google email address before signing in"
    );

    // 5. New Google user creation -> 200 + HTTP-only cookie + CSRF token
    const googleEmail = `google-qa-${Date.now()}@example.com`;
    const googleUid = `firebase-uid-${Date.now()}`;
    createdEmails.push(googleEmail);

    firebaseAdmin.verifyFirebaseIdToken = async (token) => {
      assert.equal(token, "valid-google-token");
      return {
        uid: googleUid,
        email: googleEmail,
        email_verified: true,
        name: "Ananya Sharma",
      };
    };

    const googleLoginRes = await postJson("/google", { idToken: "valid-google-token" });
    assert.equal(googleLoginRes.status, 200);
    assert.equal(googleLoginRes.data.user.email, googleEmail);
    assert.equal(googleLoginRes.data.user.role, "customer");
    assert.ok(googleLoginRes.data.csrfToken);

    const cookieString = googleLoginRes.setCookies.join("; ");
    assert.ok(cookieString.includes("nivaas_token="));
    assert.ok(cookieString.includes("HttpOnly"));
    assert.ok(cookieString.includes("nivaas_csrf="));

    const dbGoogleUser = await User.findOne({ email: googleEmail });
    assert.ok(dbGoogleUser);
    assert.equal(dbGoogleUser.authProvider, "google");
    assert.equal(dbGoogleUser.firebaseUid, googleUid);
    assert.equal(dbGoogleUser.password, undefined);

    // 6. Passwordless Google user attempting normal login -> 400 guidance message
    const localLoginBeforeReset = await postJson("/login", {
      email: googleEmail,
      password: "Password@123",
    });
    assert.equal(localLoginBeforeReset.status, 400);
    assert.match(localLoginBeforeReset.data.message, /Google Sign-In/i);

    // 7. Google user sets local password via Forgot Password -> Reset Password
    const forgotRes = await postJson("/forgot-password", { email: googleEmail });
    assert.equal(forgotRes.status, 200);
    assert.equal(capturedResetEmails.length, 1);

    const resetUrl = capturedResetEmails[0].resetUrl;
    const rawResetToken = new URL(resetUrl).searchParams.get("token");
    assert.ok(rawResetToken);

    const validateTokenRes = await fetch(
      `${baseUrl}/reset-password/${encodeURIComponent(rawResetToken)}`
    );
    assert.equal(validateTokenRes.status, 200);

    const resetPasswordRes = await postJson("/reset-password", {
      token: rawResetToken,
      password: "NivaasPass@2026",
    });
    assert.equal(resetPasswordRes.status, 200);

    // Verify customer can now sign in with email & newly set password too
    const localLoginAfterReset = await postJson("/login", {
      email: googleEmail,
      password: "NivaasPass@2026",
    });
    assert.equal(localLoginAfterReset.status, 200);
    assert.equal(localLoginAfterReset.data.user.email, googleEmail);

    // 8. Suspended Google account is rejected -> 403
    await User.updateOne({ _id: dbGoogleUser._id }, { $set: { isActive: false } });
    const suspendedRes = await postJson("/google", { idToken: "valid-google-token" });
    assert.equal(suspendedRes.status, 403);
    assert.equal(
      suspendedRes.data.message,
      "Your account has been suspended. Please contact support."
    );

    // 9. Existing local user signing in with Google links firebaseUid & preserves role
    const localEmail = `local-link-${Date.now()}@example.com`;
    const localGoogleUid = `firebase-local-uid-${Date.now()}`;
    createdEmails.push(localEmail);

    const registerRes = await postJson("/register", {
      name: "Vikram Nair",
      email: localEmail,
      phone: "9876543210",
      password: "LocalUser@2026",
    });
    assert.equal(registerRes.status, 201);

    firebaseAdmin.verifyFirebaseIdToken = async () => ({
      uid: localGoogleUid,
      email: localEmail,
      email_verified: true,
      name: "Vikram Google",
    });
    const linkedRes = await postJson("/google", { idToken: "link-token" });
    assert.equal(linkedRes.status, 200);
    assert.equal(linkedRes.data.user.email, localEmail);

    const dbLinkedUser = await User.findOne({ email: localEmail });
    assert.equal(dbLinkedUser.firebaseUid, localGoogleUid);
    assert.ok(dbLinkedUser.password);
  } finally {
    firebaseAdmin.verifyFirebaseIdToken = originalVerify;
    emailService.sendPasswordResetEmail = originalSendPasswordResetEmail;

    if (createdEmails.length > 0 && mongoose.connection.readyState === 1) {
      await User.deleteMany({ email: { $in: createdEmails } });
    }

    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }

    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  }
});
