import { AlertCircle, RefreshCw, WifiOff, ShieldAlert } from "lucide-react";
import Button from "./Button";

/**
 * Reusable Error / Offline / Unauthorized state component.
 * @param {{ variant?: "error" | "offline" | "unauthorized", title?: string, message?: string, onRetry?: () => void }} props
 */
export default function ErrorState({
  variant = "error",
  title,
  message,
  onRetry,
}) {
  const config = {
    offline: {
      icon: WifiOff,
      defaultTitle: "You appear to be offline",
      defaultMessage:
        "Please check your internet connection and try again.",
    },
    unauthorized: {
      icon: ShieldAlert,
      defaultTitle: "Access restricted",
      defaultMessage:
        "You do not have permission to view this page. Please sign in with an authorized account.",
    },
    error: {
      icon: AlertCircle,
      defaultTitle: "Something went wrong",
      defaultMessage:
        "We could not load this information right now. Please try again.",
    },
  }[variant] || {
    icon: AlertCircle,
    defaultTitle: "Something went wrong",
    defaultMessage: "Please try again.",
  };

  const Icon = config.icon;

  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center rounded-[16px] border border-border bg-white px-6 py-12 text-center shadow-[0_6px_24px_rgba(16,32,45,0.06)]"
    >
      <div className="flex h-14 w-14 items-center justify-center rounded-full border border-sale/25 bg-sale/5 text-sale">
        <Icon className="h-6 w-6 stroke-[1.75]" aria-hidden="true" />
      </div>
      <h3 className="mt-4 font-serif text-xl font-semibold text-ink">
        {title || config.defaultTitle}
      </h3>
      <p className="mt-2 max-w-md text-[15px] text-muted">
        {message || config.defaultMessage}
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        {onRetry && (
          <Button variant="primary" onClick={onRetry}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Try again
          </Button>
        )}
        {variant === "unauthorized" && (
          <Button to="/login" variant="secondary">
            Go to sign in
          </Button>
        )}
      </div>
    </div>
  );
}
