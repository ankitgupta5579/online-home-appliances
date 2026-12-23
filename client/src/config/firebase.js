const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY?.trim(),
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim(),
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim(),
  appId: import.meta.env.VITE_FIREBASE_APP_ID?.trim(),
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.authDomain &&
    firebaseConfig.projectId &&
    firebaseConfig.appId
);

const GOOGLE_REDIRECT_FLAG = "nivaas_google_redirect_pending";

let cachedFirebase = null;
let firebaseInitPromise = null;

async function getFirebaseClient() {
  if (!isFirebaseConfigured) {
    throw new Error(
      "Google Sign-In is not configured yet. Please add Firebase web config environment variables."
    );
  }

  if (cachedFirebase) {
    return cachedFirebase;
  }

  if (!firebaseInitPromise) {
    firebaseInitPromise = (async () => {
      const [{ initializeApp, getApps, getApp }, authModule] =
        await Promise.all([import("firebase/app"), import("firebase/auth")]);

      const app =
        getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
      const auth = authModule.getAuth(app);

      // Do NOT await authStateReady() here: keeping initialization instant preserves
      // the user click gesture so Safari/Chrome mobile do not block signInWithPopup().
      cachedFirebase = { auth, authModule };
      return cachedFirebase;
    })().catch((err) => {
      firebaseInitPromise = null;
      throw err;
    });
  }

  return firebaseInitPromise;
}

export function preloadFirebaseAuth() {
  if (!isFirebaseConfigured) return;
  void getFirebaseClient()
    .then(({ auth }) => {
      if (typeof auth.authStateReady === "function") {
        return auth.authStateReady().catch(() => {});
      }
      return undefined;
    })
    .catch(() => {});
}

export function mapFirebaseAuthError(error) {
  const code = error?.code || "";

  switch (code) {
    case "auth/popup-closed-by-user":
      return "Google sign-in was cancelled before completion.";
    case "auth/cancelled-popup-request":
      return "Another sign-in window is already open. Please finish or close it and try again.";
    case "auth/popup-blocked":
      return "Pop-up was blocked by your browser. Redirecting to Google Sign-In instead...";
    case "auth/unauthorized-domain":
      return "This domain is not authorized for Google Sign-In in Firebase Console.";
    case "auth/network-request-failed":
      return "Network error during Google Sign-In. Please check your connection and try again.";
    case "auth/operation-not-allowed":
      return "Google Sign-In provider is not enabled in Firebase Authentication.";
    case "auth/account-exists-with-different-credential":
      return "An account already exists with this email using another sign-in method. Sign in with your email and password first.";
    case "auth/user-disabled":
      return "This Google account has been disabled in Firebase Authentication.";
    case "auth/too-many-requests":
      return "Too many Google Sign-In attempts. Please wait a minute and try again.";
    case "auth/missing-initial-state":
    case "auth/web-storage-unsupported":
      return "Browser privacy settings blocked redirect sign-in state. Please allow pop-ups or cookies for this site and try again.";
    case "auth/invalid-api-key":
    case "auth/app-not-authorized":
      return "Firebase web credentials are invalid or restricted for this domain.";
    case "auth/internal-error":
      return "Google Sign-In encountered a temporary browser/Firebase error. Please allow pop-ups for this site and try again.";
    default:
      return error?.message || "Google Sign-In failed. Please try again.";
  }
}

export async function signInWithGooglePopup() {
  const { auth, authModule } = await getFirebaseClient();
  const provider = new authModule.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });

  try {
    const result = await authModule.signInWithPopup(auth, provider);
    const idToken = await result.user.getIdToken();

    // Nivaas maintains its own HTTP-only JWT cookie session on the backend,
    // so clear the temporary Firebase client session once we have the ID token.
    await authModule.signOut(auth).catch(() => {});

    return { idToken, redirected: false };
  } catch (error) {
    if (error?.code === "auth/popup-blocked") {
      try {
        sessionStorage.setItem(GOOGLE_REDIRECT_FLAG, "1");
      } catch {
        // ignore storage errors
      }
      await authModule.signInWithRedirect(auth, provider);
      return { idToken: null, redirected: true };
    }

    throw new Error(mapFirebaseAuthError(error), { cause: error });
  }
}

let pendingRedirectPromise = null;

export async function consumeGoogleRedirectResult() {
  if (!isFirebaseConfigured) return null;

  let pending;
  try {
    pending = sessionStorage.getItem(GOOGLE_REDIRECT_FLAG) === "1";
  } catch {
    pending = false;
  }

  if (!pending) return null;
  if (pendingRedirectPromise) return pendingRedirectPromise;

  pendingRedirectPromise = (async () => {
    try {
      const { auth, authModule } = await getFirebaseClient();
      const result = await authModule.getRedirectResult(auth);
      if (!result?.user) {
        throw new Error(
          "Google redirect sign-in could not complete because your browser blocked third-party sign-in storage. Please allow pop-ups for this site and click Continue with Google again."
        );
      }

      const idToken = await result.user.getIdToken();
      await authModule.signOut(auth).catch(() => {});
      return idToken;
    } catch (error) {
      throw new Error(mapFirebaseAuthError(error), { cause: error });
    } finally {
      pendingRedirectPromise = null;
      try {
        sessionStorage.removeItem(GOOGLE_REDIRECT_FLAG);
      } catch {
        // ignore storage errors
      }
    }
  })();

  return pendingRedirectPromise;
}
