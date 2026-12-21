const DEFAULT_INTERVAL_MS = 10 * 60 * 1000; // 10 minutes (< Render's 15-min idle threshold)
const MIN_INTERVAL_MS = 60 * 1000;

/**
 * Resolve the public /api/health URL used to keep free-tier Render hosting active.
 * Prefers explicit KEEPALIVE_URL, then Render's automatic RENDER_EXTERNAL_URL env var.
 */
const resolveKeepAliveUrl = (env = process.env) => {
  const explicitUrl = String(env.KEEPALIVE_URL || "").trim();
  if (explicitUrl) {
    return explicitUrl;
  }

  const renderBaseUrl = String(env.RENDER_EXTERNAL_URL || "")
    .trim()
    .replace(/\/+$/, "");

  if (renderBaseUrl) {
    return `${renderBaseUrl}/api/health`;
  }

  return null;
};

/**
 * Start periodic keepalive pings in production using the ESM `keepalive-server` package.
 */
const startKeepAlive = async ({
  env = process.env,
  pingLoader = () => import("keepalive-server"),
} = {}) => {
  if (env.NODE_ENV !== "production" || env.KEEPALIVE_ENABLED === "false") {
    return { started: false, reason: "non-production-or-disabled" };
  }

  const targetUrl = resolveKeepAliveUrl(env);
  if (!targetUrl) {
    return { started: false, reason: "missing-url" };
  }

  try {
    new URL(targetUrl);
  } catch {
    console.warn("Keep-alive skipped: invalid KEEPALIVE_URL configured.");
    return { started: false, reason: "invalid-url" };
  }

  const parsedInterval = Number(env.KEEPALIVE_INTERVAL_MS);
  const intervalMs = Math.max(
    MIN_INTERVAL_MS,
    Number.isFinite(parsedInterval) && parsedInterval > 0
      ? parsedInterval
      : DEFAULT_INTERVAL_MS
  );

  try {
    const { ping } = await pingLoader();
    ping(intervalMs, targetUrl, 15000);
    console.log(
      `Keep-alive pinger active every ${Math.round(intervalMs / 1000)}s -> ${targetUrl}`
    );
    return { started: true, intervalMs, targetUrl };
  } catch (error) {
    console.warn("Keep-alive initialization skipped:", error.message);
    return { started: false, reason: "import-failed" };
  }
};

module.exports = {
  resolveKeepAliveUrl,
  startKeepAlive,
};
