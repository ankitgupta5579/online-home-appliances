const cache = new Map();

/**
 * Simple in-memory TTL cache for hot public storefront queries.
 */
const getCached = (key) => {
  const entry = cache.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    cache.delete(key);
    return null;
  }
  return entry.value;
};

const setCached = (key, value, ttlMs = 60 * 1000) => {
  cache.set(key, {
    value,
    expiresAt: Date.now() + ttlMs,
  });
};

const clearStoreCache = () => {
  cache.clear();
};

module.exports = {
  getCached,
  setCached,
  clearStoreCache,
};
