export const MAX_CHAT_HISTORY = 10;

/**
 * Initial UI-only greeting message for a fresh chat session.
 */
export function createInitialMessages(greeting) {
  return [
    {
      id: "welcome",
      role: "assistant",
      text: greeting,
      isGreeting: true,
    },
  ];
}

/**
 * Build clean conversation history for the backend:
 * - Excludes UI greeting ("welcome"), error bubbles, and failed user messages.
 * - Preserves only completed user/assistant turns within the recent window.
 * - Never starts the history slice with a dangling assistant turn.
 */
export function buildChatHistory(messages = [], excludeMessageId = null) {
  const cleaned = (Array.isArray(messages) ? messages : [])
    .filter(
      (msg) =>
        msg &&
        msg.id !== "welcome" &&
        !msg.isGreeting &&
        msg.id !== excludeMessageId &&
        !msg.failed &&
        (msg.role === "user" || msg.role === "assistant") &&
        typeof msg.text === "string" &&
        msg.text.trim().length > 0
    )
    .map((msg) => ({
      role: msg.role,
      text: msg.text.trim(),
    }))
    .slice(-MAX_CHAT_HISTORY);

  if (cleaned[0]?.role === "assistant") {
    cleaned.shift();
  }

  return cleaned;
}

/**
 * Prepare messages array when retrying a failed message so the customer question
 * is reused in-place instead of being duplicated, and the error bubble is cleared.
 */
export function prepareRetryState(messages = [], failedUserId, errorId) {
  return (Array.isArray(messages) ? messages : [])
    .filter((msg) => msg.id !== errorId && msg.role !== "error")
    .map((msg) =>
      msg.id === failedUserId ? { ...msg, failed: false } : msg
    );
}

/**
 * Mark a user turn as failed and append an error bubble (UI only).
 */
export function applyFailureState(messages = [], failedUserId, errorMsg) {
  return [
    ...(Array.isArray(messages) ? messages : [])
      .filter((msg) => msg.role !== "error")
      .map((msg) =>
        msg.id === failedUserId ? { ...msg, failed: true } : msg
      ),
    errorMsg,
  ];
}
