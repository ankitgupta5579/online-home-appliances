const crypto = require("crypto");

const TOKEN_COOKIE_NAME = "nivaas_token";
const CSRF_COOKIE_NAME = "nivaas_csrf";

const getCookieOptions = ({ httpOnly = true, maxAge } = {}) => {
  const isProd = process.env.NODE_ENV === "production";
  const sameSite = process.env.COOKIE_SAME_SITE || (isProd ? "none" : "lax");
  const secure =
    process.env.COOKIE_SECURE !== undefined
      ? process.env.COOKIE_SECURE === "true"
      : isProd || sameSite === "none";

  const options = {
    httpOnly,
    secure,
    sameSite,
    path: "/",
  };

  if (maxAge !== undefined) {
    options.maxAge = maxAge;
  }

  return options;
};

const generateCsrfToken = () => crypto.randomBytes(24).toString("hex");

const setAuthCookies = (res, jwtToken) => {
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
  const csrfToken = generateCsrfToken();

  res.cookie(
    TOKEN_COOKIE_NAME,
    jwtToken,
    getCookieOptions({ httpOnly: true, maxAge: sevenDaysMs })
  );
  res.cookie(
    CSRF_COOKIE_NAME,
    csrfToken,
    getCookieOptions({ httpOnly: false, maxAge: sevenDaysMs })
  );

  return csrfToken;
};

const ensureCsrfCookie = (req, res) => {
  const existing = req.cookies?.[CSRF_COOKIE_NAME];
  if (typeof existing === "string" && /^[a-f0-9]{48}$/i.test(existing)) {
    return existing;
  }

  const csrfToken = generateCsrfToken();
  res.cookie(
    CSRF_COOKIE_NAME,
    csrfToken,
    getCookieOptions({ httpOnly: false, maxAge: 7 * 24 * 60 * 60 * 1000 })
  );
  return csrfToken;
};

const clearAuthCookies = (res) => {
  res.clearCookie(TOKEN_COOKIE_NAME, getCookieOptions({ httpOnly: true }));
  res.clearCookie(CSRF_COOKIE_NAME, getCookieOptions({ httpOnly: false }));
};

const PRE_AUTH_EXEMPT_PREFIXES = [
  "/api/webhooks",
  "/api/auth/login",
  "/api/auth/register",
  "/api/auth/google",
  "/api/auth/forgot-password",
  "/api/auth/reset-password",
];

const verifyCsrf = (req, res, next) => {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    return next();
  }

  // Webhooks use HMAC verification; credential/reset entrypoints issue fresh auth cookies.
  const requestPath = String(req.originalUrl || "").split("?")[0];
  if (
    PRE_AUTH_EXEMPT_PREFIXES.some(
      (prefix) => requestPath === prefix || requestPath.startsWith(`${prefix}/`)
    )
  ) {
    return next();
  }

  // Enforce double-submit CSRF token whenever cookie-based auth is active.
  if (!req.cookies?.[TOKEN_COOKIE_NAME]) {
    return next();
  }

  const cookieToken = req.cookies?.[CSRF_COOKIE_NAME];
  const headerToken = req.headers["x-csrf-token"];

  if (
    typeof cookieToken !== "string" ||
    typeof headerToken !== "string" ||
    !cookieToken ||
    !headerToken
  ) {
    return res.status(403).json({
      message: "Invalid or missing CSRF token.",
    });
  }

  const cookieBuf = Buffer.from(cookieToken, "utf8");
  const headerBuf = Buffer.from(headerToken, "utf8");

  if (
    cookieBuf.length !== headerBuf.length ||
    !crypto.timingSafeEqual(cookieBuf, headerBuf)
  ) {
    return res.status(403).json({
      message: "Invalid or missing CSRF token.",
    });
  }

  return next();
};

module.exports = {
  TOKEN_COOKIE_NAME,
  CSRF_COOKIE_NAME,
  setAuthCookies,
  ensureCsrfCookie,
  clearAuthCookies,
  verifyCsrf,
};
