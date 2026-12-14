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
const capturedAuthEmails = [];
const originalSendPasswordResetEmail = emailService.sendPasswordResetEmail;
const originalSendAuthNotificationEmail =
  emailService.sendAuthNotificationEmail;
emailService.sendPasswordResetEmail = async (payload) => {
  capturedResetEmails.push(payload);
  return { sent: true, messageId: "mock-reset-email-id" };
};
emailService.sendAuthNotificationEmail = async (payload) => {
  capturedAuthEmails.push(payload);
  return { sent: true, messageId: "mock-auth-email-id" };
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

    // 9b. Verify confirmation emails were sent accurately for Google register,
    // local login, local register, and Google login (and skipped on rejected attempts)
    assert.deepEqual(
      capturedAuthEmails.map((mail) => ({
        to: mail.to,
        type: mail.type,
        method: mail.method,
      })),
      [
        { to: googleEmail, type: "REGISTER", method: "google" },
        { to: googleEmail, type: "LOGIN", method: "email" },
        { to: localEmail, type: "REGISTER", method: "email" },
        { to: localEmail, type: "LOGIN", method: "google" },
      ]
    );

    // Wrong password login -> 401 and must NOT send login confirmation email
    const countBeforeBadLogin = capturedAuthEmails.length;
    const wrongPassRes = await postJson("/login", {
      email: localEmail,
      password: "WrongPassword@999",
    });
    assert.equal(wrongPassRes.status, 401);
    assert.equal(capturedAuthEmails.length, countBeforeBadLogin);

    // Auth email delivery error must not break registration or login
    const prevAuthEmailMock = emailService.sendAuthNotificationEmail;
    const resilientEmail = `mail-fail-${Date.now()}@example.com`;
    createdEmails.push(resilientEmail);
    emailService.sendAuthNotificationEmail = async () => {
      throw new Error("Simulated mail transport outage");
    };
    try {
      const regRes = await postJson("/register", {
        name: "Mail Fail Safe",
        email: resilientEmail,
        phone: "9876543211",
        password: "SafeUser@2026",
      });
      assert.equal(regRes.status, 201);

      const loginRes = await postJson("/login", {
        email: resilientEmail,
        password: "SafeUser@2026",
      });
      assert.equal(loginRes.status, 200);
    } finally {
      emailService.sendAuthNotificationEmail = prevAuthEmailMock;
    }

    // 10. Multi-origin CLIENT_URL selects matching HTTPS Origin for password reset link
    const prevClientUrl = process.env.CLIENT_URL;
    try {
      process.env.CLIENT_URL = "http://localhost:5173,https://nivaas-one.vercel.app";
      const multiOriginRes = await fetch(`${baseUrl}/forgot-password`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "https://nivaas-one.vercel.app",
        },
        body: JSON.stringify({ email: localEmail }),
      });
      assert.equal(multiOriginRes.status, 200);
      const lastResetEmail = capturedResetEmails[capturedResetEmails.length - 1];
      assert.ok(
        lastResetEmail.resetUrl.startsWith(
          "https://nivaas-one.vercel.app/reset-password?token="
        )
      );
    } finally {
      if (prevClientUrl === undefined) {
        delete process.env.CLIENT_URL;
      } else {
        process.env.CLIENT_URL = prevClientUrl;
      }
    }
  } finally {
    firebaseAdmin.verifyFirebaseIdToken = originalVerify;
    emailService.sendPasswordResetEmail = originalSendPasswordResetEmail;
    emailService.sendAuthNotificationEmail = originalSendAuthNotificationEmail;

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

test("emailService uses Resend HTTPS API when RESEND_API_KEY is configured", async () => {
  const prevBrevoKey = process.env.BREVO_API_KEY;
  const prevKey = process.env.RESEND_API_KEY;
  const prevResendFrom = process.env.RESEND_FROM;
  const originalFetch = global.fetch;

  let fetchCall = null;
  try {
    delete process.env.BREVO_API_KEY;
    process.env.RESEND_API_KEY = "re_test_mock_key";
    delete process.env.RESEND_FROM;

    global.fetch = async (url, init) => {
      fetchCall = { url, init };
      return {
        ok: true,
        status: 200,
        async json() {
          return { id: "resend_msg_123" };
        },
      };
    };

    assert.equal(emailService.isEmailConfigured(), true);
    const result = await emailService.sendEmail({
      to: "customer@example.com",
      subject: "Reset your NIVAAS password",
      text: "Reset link",
      html: "<p>Reset link</p>",
    });

    assert.equal(result.sent, true);
    assert.equal(result.provider, "resend");
    assert.equal(result.messageId, "resend_msg_123");
    assert.equal(fetchCall.url, "https://api.resend.com/emails");
    const parsedBody = JSON.parse(fetchCall.init.body);
    assert.deepEqual(parsedBody.to, ["customer@example.com"]);
    assert.match(parsedBody.from, /onboarding@resend\.dev/i);
  } finally {
    global.fetch = originalFetch;
    if (prevBrevoKey === undefined) delete process.env.BREVO_API_KEY;
    else process.env.BREVO_API_KEY = prevBrevoKey;
    if (prevKey === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = prevKey;
    if (prevResendFrom === undefined) delete process.env.RESEND_FROM;
    else process.env.RESEND_FROM = prevResendFrom;
  }
});

test("emailService uses Brevo HTTPS API when BREVO_API_KEY is configured", async () => {
  const prevBrevoKey = process.env.BREVO_API_KEY;
  const prevBrevoFrom = process.env.BREVO_FROM;
  const originalFetch = global.fetch;

  let fetchCall = null;
  try {
    process.env.BREVO_API_KEY = "xkeysib_test_mock_key";
    process.env.BREVO_FROM = "Nivaas Support <nivaas.sender@gmail.com>";

    global.fetch = async (url, init) => {
      fetchCall = { url, init };
      return {
        ok: true,
        status: 201,
        async json() {
          return { messageId: "<brevo-msg-456@smtp-relay.mailin.fr>" };
        },
      };
    };

    assert.equal(emailService.isEmailConfigured(), true);
    const result = await emailService.sendEmail({
      to: "customer@example.com",
      subject: "Reset your NIVAAS password",
      text: "Reset link",
      html: "<p>Reset link</p>",
    });

    assert.equal(result.sent, true);
    assert.equal(result.provider, "brevo");
    assert.equal(result.messageId, "<brevo-msg-456@smtp-relay.mailin.fr>");
    assert.equal(fetchCall.url, "https://api.brevo.com/v3/smtp/email");
    assert.equal(fetchCall.init.headers["api-key"], "xkeysib_test_mock_key");
    const parsedBody = JSON.parse(fetchCall.init.body);
    assert.deepEqual(parsedBody.sender, {
      name: "Nivaas Support",
      email: "nivaas.sender@gmail.com",
    });
    assert.deepEqual(parsedBody.to, [{ email: "customer@example.com" }]);
    assert.equal(parsedBody.htmlContent, "<p>Reset link</p>");
    assert.equal(parsedBody.textContent, "Reset link");
  } finally {
    global.fetch = originalFetch;
    if (prevBrevoKey === undefined) delete process.env.BREVO_API_KEY;
    else process.env.BREVO_API_KEY = prevBrevoKey;
    if (prevBrevoFrom === undefined) delete process.env.BREVO_FROM;
    else process.env.BREVO_FROM = prevBrevoFrom;
  }
});
