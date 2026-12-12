import { toast } from "sonner";

export const SUCCESS_TOAST_DURATION_MS = 2500;
const PATCHED_FLAG = "__nivaasToastConfigured";

/**
 * Configure Sonner's global `toast.success` behavior so all success
 * notifications across the app auto-dismiss after 2.5s and replace any
 * currently active success notification instead of stacking duplicates.
 */
export function configureToasts() {
  if (toast[PATCHED_FLAG]) {
    return;
  }

  const originalSuccess = toast.success.bind(toast);

  toast.success = (message, data) => {
    const options = data && typeof data === "object" ? data : {};
    const normalizedMessage =
      typeof message === "string" ? message.trim() : message;

    const activeToasts =
      typeof toast.getToasts === "function" ? toast.getToasts() : [];

    for (const active of activeToasts) {
      if (active?.type === "success") {
        if (options.id !== undefined && active.id === options.id) {
          continue;
        }
        toast.dismiss(active.id);
      }
    }

    return originalSuccess(normalizedMessage, {
      ...options,
      duration: options.duration ?? SUCCESS_TOAST_DURATION_MS,
    });
  };

  toast[PATCHED_FLAG] = true;
}

configureToasts();
