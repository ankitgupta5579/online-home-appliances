import { useEffect, useRef } from "react";
import { WAKE_UP_ERROR_MESSAGE, probeBackendHealth } from "../services/api";

/**
 * Automatically probes /api/health and re-runs onRetry when a page hit a
 * transient cold-start or network error, recovering without requiring a manual click.
 */
export function useWakeUpRetry(errorMessage, onRetry, maxAttempts = 2) {
  const onRetryRef = useRef(onRetry);

  useEffect(() => {
    onRetryRef.current = onRetry;
  }, [onRetry]);

  const shouldRecover = errorMessage === WAKE_UP_ERROR_MESSAGE;

  useEffect(() => {
    if (!shouldRecover) {
      return undefined;
    }

    let cancelled = false;
    let timer = null;
    let attempts = 0;

    const scheduleProbe = () => {
      if (cancelled || attempts >= maxAttempts) return;
      const delayMs = 4000 * (attempts + 1);
      timer = setTimeout(async () => {
        if (cancelled) return;
        attempts += 1;
        const awake = await probeBackendHealth();
        if (cancelled) return;
        if (awake) {
          onRetryRef.current?.();
          return;
        }
        scheduleProbe();
      }, delayMs);
    };

    scheduleProbe();

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [shouldRecover, maxAttempts]);
}
