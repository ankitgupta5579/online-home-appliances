import axios from "axios";

/**
 * Determine whether client mock mode should be enabled.
 * Strictly opt-in in development only:
 * - Production builds never allow mock mode, even if VITE_USE_MOCK="true".
 * - Missing or non-"true" VITE_USE_MOCK defaults to false.
 *
 * @param {Record<string, unknown> | undefined} env
 * @returns {boolean}
 */
export function resolveMockMode(env) {
  if (!env || typeof env !== "object") {
    return false;
  }

  const isProd = env.PROD === true || env.MODE === "production";
  if (isProd) {
    return false;
  }

  const isDev = env.DEV === true || env.MODE === "development";
  if (!isDev) {
    return false;
  }

  return String(env.VITE_USE_MOCK ?? "").trim().toLowerCase() === "true";
}

const runtimeEnv =
  typeof import.meta !== "undefined" ? import.meta.env : undefined;

export const USE_MOCK =
  !runtimeEnv?.PROD && resolveMockMode(runtimeEnv);

const api = axios.create({
  baseURL: runtimeEnv?.VITE_API_URL || "http://localhost:5000/api",
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 35000,
});

let unauthorizedHandler = null;
let csrfTokenMemory = null;

/**
 * Register a callback invoked whenever an authenticated API response returns 401.
 * @param {(error: any) => void} handler
 */
export function registerUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

/**
 * Store or clear the double-submit CSRF token in memory (never localStorage).
 * @param {string | null} token
 */
export function setCsrfToken(token) {
  csrfTokenMemory = token || null;
}

function readCsrfCookie() {
  if (typeof document === "undefined") return null;
  const match = document.cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith("nivaas_csrf="));
  return match ? decodeURIComponent(match.split("=").slice(1).join("=")) : null;
}

api.interceptors.request.use((config) => {
  const method = String(config.method || "get").toLowerCase();
  if (["post", "put", "patch", "delete"].includes(method)) {
    const token = csrfTokenMemory || readCsrfCookie();
    if (token) {
      config.headers = config.headers || {};
      config.headers["X-CSRF-Token"] = token;
    }
  }
  return config;
});

/**
 * Determine whether an Axios error on a safe GET request is a transient cold-start
 * or gateway failure (no response, timeout, or 502/503/504) eligible for auto-retry.
 * @param {any} error
 * @returns {boolean}
 */
export function shouldRetryColdStartGet(error) {
  const config = error?.config;
  if (!config || config._skipRetry) {
    return false;
  }

  const retryCount = config._retryCount || 0;
  const isTimeout =
    error?.code === "ECONNABORTED" || /timeout/i.test(String(error?.message || ""));
  const maxRetries = isTimeout ? 1 : 2;
  if (retryCount >= maxRetries) {
    return false;
  }

  if (String(config.method || "get").toLowerCase() !== "get") {
    return false;
  }

  if (String(config.url || "").includes("/health")) {
    return false;
  }

  if (error?.code === "ERR_CANCELED" || config.signal?.aborted) {
    return false;
  }

  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return false;
  }

  const status = error?.response?.status;
  return !error?.response || status === 502 || status === 503 || status === 504;
}

export const WAKE_UP_ERROR_MESSAGE =
  "Unable to reach the store server right now (it may be waking up or temporarily unavailable). Please tap Try again in a few seconds.";

export function isConnectivityError(error) {
  return Boolean(
    !error?.response ||
      error?.code === "ECONNABORTED" ||
      error?.message === "Network Error" ||
      /timeout/i.test(String(error?.message || ""))
  );
}

/**
 * Check whether the backend health endpoint is reachable without auto-retry.
 * @returns {Promise<boolean>}
 */
export async function probeBackendHealth() {
  try {
    const res = await api.get("/health", {
      timeout: 12000,
      _skipRetry: true,
    });
    return Boolean(res?.data?.ok);
  } catch {
    return false;
  }
}

/**
 * Convert Axios / backend failures into clear customer-facing messages.
 * @param {any} error
 * @param {string} fallbackMessage
 * @returns {string}
 */
export function getStorefrontErrorMessage(error, fallbackMessage = "Something went wrong.") {
  if (isConnectivityError(error)) {
    return WAKE_UP_ERROR_MESSAGE;
  }

  return error.response?.data?.message || error.message || fallbackMessage;
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (shouldRetryColdStartGet(error)) {
      const retryCount = (error.config._retryCount || 0) + 1;
      error.config._retryCount = retryCount;
      await new Promise((resolve) => setTimeout(resolve, 2500 * retryCount));
      return api.request(error.config);
    }

    const reqUrl = String(error.config?.url || "");
    const reqMethod = String(error.config?.method || "get").toLowerCase();
    const skipHandler =
      (reqMethod === "get" && reqUrl.includes("/users/profile")) ||
      reqUrl.includes("/auth/login") ||
      reqUrl.includes("/auth/google") ||
      reqUrl.includes("/auth/register") ||
      reqUrl.includes("/auth/reset-password");

    if (
      error.response?.status === 401 &&
      !skipHandler &&
      typeof unauthorizedHandler === "function"
    ) {
      unauthorizedHandler(error);
    }
    return Promise.reject(error);
  }
);

/**
 * Simulates realistic 300-600 ms network latency in mock mode.
 * Set window.__MOCK_FORCE_ERROR__ = true in DevTools to test ErrorState flows.
 */
export async function mockRequest(resolver) {
  if (!USE_MOCK || runtimeEnv?.PROD) {
    throw new Error("Mock mode is disabled outside opt-in development.");
  }

  const delay = 300 + Math.floor(Math.random() * 300);
  await new Promise((resolve) => setTimeout(resolve, delay));

  if (typeof window !== "undefined" && window.__MOCK_FORCE_ERROR__) {
    const err = new Error("Simulated network failure. Please retry.");
    err.isNetworkError = true;
    throw err;
  }

  return resolver();
}

export default api;
