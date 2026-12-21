const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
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
