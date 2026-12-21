const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const http = require("node:http");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

test("server.js exports Express app without binding a port on Vercel and serves /api/health", async (t) => {
  const prevVercel = process.env.VERCEL;
  process.env.VERCEL = "1";

  t.after(() => {
    if (prevVercel === undefined) {
      delete process.env.VERCEL;
    } else {
      process.env.VERCEL = prevVercel;
    }
  });

  const app = require("../server");
  assert.equal(typeof app, "function");

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));

  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  const { port } = server.address();
  const res = await fetch(`http://127.0.0.1:${port}/api/health`);
  assert.equal(res.status, 200);

  const body = await res.json();
  assert.equal(body.ok, true);
  assert.equal(body.runtime, "vercel");
  assert.equal(typeof body.dbReady, "boolean");
});

test("connectDB reuses existing mongoose connection when already connected", async (t) => {
  let connectCalled = 0;
  t.mock.method(mongoose, "connect", async () => {
    connectCalled += 1;
    return mongoose;
  });

  const origDescriptor = Object.getOwnPropertyDescriptor(
    mongoose.connection,
    "readyState"
  );
  Object.defineProperty(mongoose.connection, "readyState", {
    configurable: true,
    get: () => 1,
  });

  t.after(() => {
    if (origDescriptor) {
      Object.defineProperty(mongoose.connection, "readyState", origDescriptor);
    }
  });

  const connectDB = require("../config/db");
  const conn = await connectDB();
  assert.equal(conn, mongoose.connection);
  assert.equal(connectCalled, 0);
});

test("verifyFirebaseIdToken verifies RS256 Google ID tokens via jsonwebtoken without ESM errors", async (t) => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync("rsa", {
    modulusLength: 2048,
    publicKeyEncoding: { type: "spki", format: "pem" },
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
  });

  const prevProjectId = process.env.FIREBASE_PROJECT_ID;
  const prevServicePath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH;
  process.env.FIREBASE_PROJECT_ID = "test-nivaas-proj";
  delete process.env.FIREBASE_SERVICE_ACCOUNT_PATH;

  t.mock.method(global, "fetch", async () => ({
    ok: true,
    headers: { get: () => "max-age=3600" },
    async json() {
      return { "test-kid-1": publicKey };
    },
  }));

  t.after(() => {
    if (prevProjectId === undefined) delete process.env.FIREBASE_PROJECT_ID;
    else process.env.FIREBASE_PROJECT_ID = prevProjectId;
    if (prevServicePath === undefined) delete process.env.FIREBASE_SERVICE_ACCOUNT_PATH;
    else process.env.FIREBASE_SERVICE_ACCOUNT_PATH = prevServicePath;
  });

  delete require.cache[require.resolve("../config/firebaseAdmin")];
  const firebaseAdmin = require("../config/firebaseAdmin");

  const validToken = jwt.sign(
    {
      sub: "firebase-user-123",
      email: "user@example.com",
      email_verified: true,
      name: "Test User",
      auth_time: Math.floor(Date.now() / 1000) - 5,
    },
    privateKey,
    {
      algorithm: "RS256",
      keyid: "test-kid-1",
      audience: "test-nivaas-proj",
      issuer: "https://securetoken.google.com/test-nivaas-proj",
      expiresIn: "1h",
    }
  );

  const decoded = await firebaseAdmin.verifyFirebaseIdToken(validToken);
  assert.equal(decoded.uid, "firebase-user-123");
  assert.equal(decoded.email, "user@example.com");

  await assert.rejects(
    () => firebaseAdmin.verifyFirebaseIdToken("not-a-valid-jwt"),
    /invalid header/i
  );
});
