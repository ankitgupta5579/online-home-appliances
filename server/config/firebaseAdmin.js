const fs = require("fs");
const path = require("path");
const { cert, getApp, getApps, initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");

const loadServiceAccount = () => {
  const accountPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH;
  const projectId = process.env.FIREBASE_PROJECT_ID?.trim();
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim();
  const privateKey = process.env.FIREBASE_PRIVATE_KEY;

  if (typeof accountPath === "string" && accountPath.trim()) {
    const resolvedPath = path.isAbsolute(accountPath.trim())
      ? accountPath.trim()
      : path.resolve(process.cwd(), accountPath.trim());

    if (fs.existsSync(resolvedPath)) {
      const raw = fs.readFileSync(resolvedPath, "utf8");
      return JSON.parse(raw);
    }

    // If the file path is not present on disk, only error when individual env vars are absent.
    if (!(projectId && clientEmail && privateKey)) {
      throw new Error("Configured FIREBASE_SERVICE_ACCOUNT_PATH file was not found");
    }
  }

  if (projectId && clientEmail && privateKey) {
    return {
      projectId,
      clientEmail,
      privateKey: privateKey.replace(/\\n/g, "\n"),
    };
  }

  return null;
};

const isFirebaseAdminConfigured = () => {
  if (getApps().length > 0) return true;
  try {
    return Boolean(loadServiceAccount());
  } catch {
    return false;
  }
};

const getFirebaseAdminApp = () => {
  if (getApps().length > 0) {
    return getApp();
  }

  const serviceAccount = loadServiceAccount();
  if (!serviceAccount) {
    const err = new Error("Google Sign-In is not configured on the server yet.");
    err.statusCode = 503;
    throw err;
  }

  return initializeApp({
    credential: cert(serviceAccount),
  });
};

const verifyFirebaseIdToken = async (idToken) => {
  const app = getFirebaseAdminApp();
  const decoded = await getAuth(app).verifyIdToken(idToken);
  return decoded;
};

module.exports = {
  isFirebaseAdminConfigured,
  getFirebaseAdminApp,
  verifyFirebaseIdToken,
};
