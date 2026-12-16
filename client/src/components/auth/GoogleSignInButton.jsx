import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import { USE_MOCK } from "../../services/api";
import {
  consumeGoogleRedirectResult,
  isFirebaseConfigured,
  preloadFirebaseAuth,
  signInWithGooglePopup,
} from "../../config/firebase";

function GoogleIcon() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export default function GoogleSignInButton({
  label = "Continue with Google",
  onSuccess,
  onError,
}) {
  const { googleLogin } = useAuth();
  const [isLoading, setIsLoading] = useState(false);

  const canAttempt = isFirebaseConfigured || USE_MOCK;

  // Pre-warm Firebase Auth on mount so clicking Continue with Google opens
  // the popup synchronously within the user-click gesture, plus complete any redirect return.
  useEffect(() => {
    if (USE_MOCK || !isFirebaseConfigured) return undefined;

    let active = true;
    preloadFirebaseAuth();

    consumeGoogleRedirectResult()
      .then(async (idToken) => {
        if (!active || !idToken) return;
        setIsLoading(true);
        const user = await googleLogin(idToken);
        if (active) {
          onSuccess?.(user);
        }
      })
      .catch((error) => {
        if (!active) return;
        const message =
          error?.response?.data?.message ||
          error?.message ||
          "Google Sign-In failed. Please try again.";
        onError?.(message);
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [googleLogin, onError, onSuccess]);

  const handleGoogleClick = async () => {
    if (isLoading) return;
    setIsLoading(true);
    onError?.("");

    try {
      if (USE_MOCK) {
        const user = await googleLogin("mock-firebase-id-token");
        onSuccess?.(user);
        return;
      }

      const { idToken, redirected } = await signInWithGooglePopup();
      if (redirected || !idToken) {
        return;
      }

      const user = await googleLogin(idToken);
      onSuccess?.(user);
    } catch (error) {
      const message =
        error?.response?.data?.message ||
        error?.message ||
        "Google Sign-In failed. Please try again.";
      onError?.(message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-1.5">
      <button
        type="button"
        onClick={handleGoogleClick}
        disabled={isLoading || !canAttempt}
        className="flex w-full min-h-[44px] cursor-pointer items-center justify-center gap-2.5 rounded-[8px] border border-bone bg-white px-4 py-2.5 text-sm font-medium text-ink transition hover:bg-stone-50 focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isLoading ? (
          <Loader2 className="h-4 w-4 animate-spin text-muted" />
        ) : (
          <GoogleIcon />
        )}
        <span>{isLoading ? "Signing in with Google..." : label}</span>
      </button>
      {!canAttempt && (
        <p className="text-center text-xs text-muted">
          Google Sign-In activates once Firebase web credentials are added to{" "}
          <code>client/.env</code>.
        </p>
      )}
    </div>
  );
}
