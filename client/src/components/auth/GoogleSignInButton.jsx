import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import { USE_MOCK } from "../../services/api";
import { formatAuthErrorMessage } from "../../services/authService";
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
  const onSuccessRef = useRef(onSuccess);
  const onErrorRef = useRef(onError);

  useEffect(() => {
    onSuccessRef.current = onSuccess;
    onErrorRef.current = onError;
  }, [onSuccess, onError]);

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
          onSuccessRef.current?.(user);
        }
      })
      .catch((error) => {
        if (!active) return;
        onErrorRef.current?.(
          formatAuthErrorMessage(
            error,
            "Google Sign-In failed. Please try again."
          )
        );
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [googleLogin]);

  const handleGoogleClick = async () => {
    if (isLoading) return;
    setIsLoading(true);
    onErrorRef.current?.("");

    try {
      if (USE_MOCK) {
        const user = await googleLogin("mock-firebase-id-token");
        onSuccessRef.current?.(user);
        return;
      }

      const { idToken, redirected } = await signInWithGooglePopup();
      if (redirected || !idToken) {
        return;
      }

      const user = await googleLogin(idToken);
      onSuccessRef.current?.(user);
    } catch (error) {
      onErrorRef.current?.(
        formatAuthErrorMessage(
          error,
          "Google Sign-In failed. Please try again."
        )
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-1.5">
      <button
        type="button"
        onClick={handleGoogleClick}
        onMouseEnter={preloadFirebaseAuth}
        onFocus={preloadFirebaseAuth}
        disabled={isLoading || !canAttempt}
        className="flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2.5 rounded-[10px] border border-border bg-white px-4 py-2.5 text-[15px] font-medium text-ink transition-colors hover:border-accent hover:bg-surface-alt focus:outline-none focus:ring-2 focus:ring-accent/40 disabled:cursor-not-allowed disabled:opacity-60"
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
