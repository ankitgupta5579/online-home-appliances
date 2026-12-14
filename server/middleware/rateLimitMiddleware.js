const buckets = new Map();

/**
 * Lightweight in-memory rate limiter for sensitive endpoints.
 * Falls back cleanly without external dependencies.
 */
const createRateLimiter = ({
  windowMs = 15 * 60 * 1000,
  max = 20,
  message = "Too many requests. Please try again later.",
} = {}) => {
  return (req, res, next) => {
    const ip =
      req.ip ||
      req.headers["x-forwarded-for"]?.split(",")[0]?.trim() ||
      "unknown";
    const routePath = req.route?.path || req.path;
    const key = `${req.baseUrl}:${routePath}:${ip}`;
    const now = Date.now();

    const entry = buckets.get(key);
    if (!entry || entry.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }

    entry.count += 1;

    if (entry.count > max) {
      const retryAfterSec = Math.ceil((entry.resetAt - now) / 1000);
      res.set("Retry-After", String(Math.max(1, retryAfterSec)));
      return res.status(429).json({ message });
    }

    // Prune expired buckets occasionally to keep memory bounded.
    if (buckets.size > 5000) {
      for (const [bucketKey, bucketValue] of buckets.entries()) {
        if (bucketValue.resetAt <= now) {
          buckets.delete(bucketKey);
        }
      }
    }

    return next();
  };
};

module.exports = { createRateLimiter };
