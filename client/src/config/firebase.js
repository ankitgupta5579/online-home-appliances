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

let cachedFirebase = null;

async function getFirebaseClient() {
  if (!isFirebaseConfigured) {
    throw new Error(
      "Google Sign-In is not configured yet. Please add Firebase web config environment variables."
    );
  }

  if (cachedFirebase) {
    return cachedFirebase;
  }

  const [{ initializeApp, getApps, getApp }, authModule] = await Promise.all([
    import("firebase/app"),
    import("firebase/auth"),
  ]);

  const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  const auth = authModule.getAuth(app);

  cachedFirebase = { auth, authModule };
  return cachedFirebase;
}

function mapFirebaseAuthError(error) {
  const code = error?.code || "";

  switch (code) {
    case "auth/popup-closed-by-user":
      return "Google sign-in was cancelled before completion.";
    case "auth/cancelled-popup-request":
      return "Another sign-in window is already open. Please try again.";
    case "auth/popup-blocked":
      return "Pop-up was blocked by your browser. Please allow pop-ups and try again.";
    case "auth/unauthorized-domain":
      return "This domain is not authorized for Google Sign-In in Firebase Console.";
    case "auth/network-request-failed":
      return "Network error during Google Sign-In. Please check your connection and try again.";
    case "auth/operation-not-allowed":
      return "Google Sign-In provider is not enabled in Firebase Authentication.";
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

    return idToken;
  } catch (error) {
    throw new Error(mapFirebaseAuthError(error), { cause: error });
  }
}
