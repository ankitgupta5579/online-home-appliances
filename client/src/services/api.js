import axios from "axios";

export const USE_MOCK = import.meta.env.VITE_USE_MOCK !== "false";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 15000,
});

let unauthorizedHandler = null;

/**
 * Register a callback invoked whenever an API response returns 401 Unauthorized.
 * @param {() => void} handler
 */
export function registerUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

/**
 * Attach or clear the Bearer token on the central Axios instance.
 * NOTE: localStorage is not a secure token store; HTTP-only secure cookies are the production goal.
 * @param {string | null} token
 */
export function setAuthToken(token) {
  if (token) {
    api.defaults.headers.common.Authorization = `Bearer ${token}`;
  } else {
    delete api.defaults.headers.common.Authorization;
  }
}

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && typeof unauthorizedHandler === "function") {
      unauthorizedHandler();
    }
    return Promise.reject(error);
  }
);

/**
 * Simulates realistic 300-600 ms network latency in mock mode.
 * Set window.__MOCK_FORCE_ERROR__ = true in DevTools to test ErrorState flows.
 */
export async function mockRequest(resolver) {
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
