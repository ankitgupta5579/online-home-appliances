const fs = require("fs");
const path = require("path");
const jwt = require("jsonwebtoken");

const FIREBASE_CERTS_URL =
  "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com";

let cachedCerts = null;
let cachedCertsExpiresAt = 0;

const getFirebaseProjectId = () => {
  const accountPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH;
  const projectId = process.env.FIREBASE_PROJECT_ID?.trim();

  if (typeof accountPath === "string" && accountPath.trim()) {
    const resolvedPath = path.isAbsolute(accountPath.trim())
      ? accountPath.trim()
      : path.resolve(process.cwd(), accountPath.trim());

    if (fs.existsSync(resolvedPath)) {
      try {
        const raw = fs.readFileSync(resolvedPath, "utf8");
        const parsed = JSON.parse(raw);
        if (parsed?.project_id) {
          return String(parsed.project_id).trim();
        }
      } catch {
        // fall through to env vars
      }
    } else if (!projectId) {
      throw new Error("Configured FIREBASE_SERVICE_ACCOUNT_PATH file was not found");
    }
  }

  return projectId || null;
};

const isFirebaseAdminConfigured = () => {
  try {
    return Boolean(getFirebaseProjectId());
  } catch {
    return false;
  }
};

const parseMaxAgeSeconds = (cacheControlHeader) => {
  const match = String(cacheControlHeader || "").match(/max-age=(\d+)/i);
  const seconds = match ? Number(match[1]) : 3600;
  return Number.isFinite(seconds) && seconds > 0 ? Math.max(60, seconds) : 3600;
};

const fetchGooglePublicCerts = async (forceRefresh = false) => {
  const now = Date.now();
  if (!forceRefresh && cachedCerts && now < cachedCertsExpiresAt) {
    return cachedCerts;
  }

  const response = await fetch(FIREBASE_CERTS_URL);
  if (!response.ok) {
    throw new Error(`Failed to fetch Firebase public keys (${response.status})`);
  }

  const certs = await response.json();
  if (!certs || typeof certs !== "object") {
    throw new Error("Invalid Firebase public keys response");
  }

  const maxAgeMs = parseMaxAgeSeconds(response.headers.get("cache-control")) * 1000;
  cachedCerts = certs;
  cachedCertsExpiresAt = now + maxAgeMs;
  return certs;
};

const verifyFirebaseIdToken = async (idToken) => {
  const projectId = getFirebaseProjectId();
  if (!projectId) {
    const err = new Error("Google Sign-In is not configured on the server yet.");
    err.statusCode = 503;
    throw err;
  }

  const decodedUnverified = jwt.decode(idToken, { complete: true });
  const header = decodedUnverified?.header;

  if (!header || header.alg !== "RS256" || typeof header.kid !== "string" || !header.kid) {
    throw new Error("Firebase ID token has invalid header");
  }

  let certs = await fetchGooglePublicCerts(false);
  let publicCert = certs[header.kid];

  if (!publicCert) {
    certs = await fetchGooglePublicCerts(true);
    publicCert = certs[header.kid];
  }

  if (!publicCert) {
    throw new Error("Firebase ID token key ID not found");
  }

  const payload = jwt.verify(idToken, publicCert, {
    algorithms: ["RS256"],
    audience: projectId,
    issuer: `https://securetoken.google.com/${projectId}`,
  });

  if (typeof payload?.sub !== "string" || !payload.sub || payload.sub.length > 128) {
    throw new Error("Firebase ID token subject is invalid");
  }

  const nowSeconds = Math.floor(Date.now() / 1000);
  if (payload.auth_time !== undefined && Number(payload.auth_time) > nowSeconds + 60) {
    throw new Error("Firebase ID token auth_time is in the future");
  }

  return {
    ...payload,
    uid: payload.sub,
  };
};

module.exports = {
  isFirebaseAdminConfigured,
  getFirebaseProjectId,
  verifyFirebaseIdToken,
};
