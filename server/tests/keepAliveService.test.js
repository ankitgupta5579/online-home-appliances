const test = require("node:test");
const assert = require("node:assert/strict");
const {
  resolveKeepAliveUrl,
  startKeepAlive,
} = require("../services/keepAliveService");

test("resolveKeepAliveUrl prefers explicit KEEPALIVE_URL and falls back to RENDER_EXTERNAL_URL", () => {
  assert.equal(
    resolveKeepAliveUrl({
      KEEPALIVE_URL: "https://custom.example.com/api/health",
      RENDER_EXTERNAL_URL: "https://nivaas-backend-71sd.onrender.com/",
    }),
    "https://custom.example.com/api/health"
  );

  assert.equal(
    resolveKeepAliveUrl({
      RENDER_EXTERNAL_URL: "https://nivaas-backend-71sd.onrender.com/",
    }),
    "https://nivaas-backend-71sd.onrender.com/api/health"
  );

  assert.equal(resolveKeepAliveUrl({}), null);
});

test("startKeepAlive skips in non-production or when disabled and invokes keepalive-server in production", async () => {
  const devResult = await startKeepAlive({
    env: {
      NODE_ENV: "development",
      RENDER_EXTERNAL_URL: "https://nivaas-backend-71sd.onrender.com",
    },
  });
  assert.equal(devResult.started, false);
  assert.equal(devResult.reason, "non-production-or-disabled");

  const calls = [];
  const prodResult = await startKeepAlive({
    env: {
      NODE_ENV: "production",
      RENDER_EXTERNAL_URL: "https://nivaas-backend-71sd.onrender.com/",
      KEEPALIVE_INTERVAL_MS: "30000", // clamped to min 60000ms
    },
    pingLoader: async () => ({
      ping: (intervalMs, url, timeoutMs) => {
        calls.push({ intervalMs, url, timeoutMs });
      },
    }),
  });

  assert.equal(prodResult.started, true);
  assert.equal(prodResult.intervalMs, 60000);
  assert.equal(
    prodResult.targetUrl,
    "https://nivaas-backend-71sd.onrender.com/api/health"
  );
  assert.deepEqual(calls, [
    {
      intervalMs: 60000,
      url: "https://nivaas-backend-71sd.onrender.com/api/health",
      timeoutMs: 15000,
    },
  ]);

  // Verify the installed ESM keepalive-server package imports cleanly via dynamic import()
  const pkg = await import("keepalive-server");
  assert.equal(typeof pkg.ping, "function");
});
