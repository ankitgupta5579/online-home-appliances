import test from "node:test";
import assert from "node:assert/strict";
import {
  applyFailureState,
  buildChatHistory,
  createInitialMessages,
  prepareRetryState,
} from "../chatHistory.js";
import {
  cleanSpeechText,
  mapSpeechError,
  selectNaturalVoice,
} from "../voiceSupport.js";

test("Test A & E: New session starts with welcome only, and normal 2-turn preserves long assistant response", () => {
  const sessionMessages = createInitialMessages("Hello from Nivaas Assistant!");
  assert.equal(sessionMessages.length, 1);
  assert.equal(buildChatHistory(sessionMessages).length, 0);

  const q1 = "Compare Samsung 236L and LG 242L refrigerators.";
  const longR1 = `${"Detailed comparison point.\n".repeat(120)}End of comparison.`;
  assert.ok(longR1.length > 2000);

  const afterTurn1 = [
    ...sessionMessages,
    { id: "u-1", role: "user", text: q1, failed: false },
    { id: "a-1", role: "assistant", text: longR1 },
  ];

  const historyForTurn2 = buildChatHistory(afterTurn1);
  assert.deepEqual(historyForTurn2, [
    { role: "user", text: q1 },
    { role: "assistant", text: longR1 },
  ]);
});

test("Test B: Three-turn conversation preserves all previous turns in order", () => {
  const messages = [
    ...createInitialMessages("Welcome"),
    { id: "u-1", role: "user", text: "Q1" },
    { id: "a-1", role: "assistant", text: "R1" },
    { id: "u-2", role: "user", text: "Q2" },
    { id: "a-2", role: "assistant", text: "R2" },
  ];

  assert.deepEqual(buildChatHistory(messages), [
    { role: "user", text: "Q1" },
    { role: "assistant", text: "R1" },
    { role: "user", text: "Q2" },
    { role: "assistant", text: "R2" },
  ]);
});

test("Test C: Retry clears error bubble and never duplicates user question or leaks failed turns", () => {
  const initial = [
    ...createInitialMessages("Welcome"),
    { id: "u-1", role: "user", text: "Q1", failed: false },
    { id: "a-1", role: "assistant", text: "R1" },
    { id: "u-2", role: "user", text: "Q2", failed: false },
  ];

  const failed = applyFailureState(initial, "u-2", {
    id: "e-1",
    role: "error",
    failedUserId: "u-2",
    text: "Could not reach the assistant right now.",
  });

  // Subsequent normal turn must NOT include failed Q2 or error message
  assert.deepEqual(buildChatHistory(failed), [
    { role: "user", text: "Q1" },
    { role: "assistant", text: "R1" },
  ]);

  // Retry reuses u-2 in place and excludes u-2 from historySnapshot
  const retryHistory = buildChatHistory(failed, "u-2");
  assert.deepEqual(retryHistory, [
    { role: "user", text: "Q1" },
    { role: "assistant", text: "R1" },
  ]);

  const retriedMessages = prepareRetryState(failed, "u-2", "e-1");
  const userMessages = retriedMessages.filter((m) => m.role === "user");
  assert.equal(userMessages.length, 2);
  assert.equal(retriedMessages.filter((m) => m.role === "error").length, 0);
  assert.equal(retriedMessages.find((m) => m.id === "u-2").failed, false);
});

test("History window stays bounded and never starts with a dangling assistant turn", () => {
  const messages = createInitialMessages("Welcome");
  for (let i = 1; i <= 7; i += 1) {
    messages.push({ id: `u-${i}`, role: "user", text: `Q${i}` });
    messages.push({ id: `a-${i}`, role: "assistant", text: `R${i}` });
  }

  const history = buildChatHistory(messages);
  assert.ok(history.length <= 10);
  assert.equal(history[0].role, "user");
});

test("Voice helpers clean markdown product links, pick natural voices, and map speech error codes", () => {
  const spoken = cleanSpeechText(
    "- NIVAAS recommends **[LG 1.5 Ton AC](/products/abc123)** — ₹44,490 (4.6/5)"
  );
  assert.equal(
    spoken,
    "Niwaas recommends LG 1.5 Ton AC — 44,490 rupees (4.6 out of 5)"
  );

  const picked = selectNaturalVoice([
    { name: "Microsoft David - English (United States)", lang: "en-US", localService: true },
    { name: "Google UK English Female", lang: "en-GB", localService: false },
    { name: "Microsoft Neerja Online (Natural) - English (India)", lang: "en-IN", localService: false },
  ]);
  assert.equal(
    picked?.name,
    "Microsoft Neerja Online (Natural) - English (India)"
  );

  assert.match(mapSpeechError("not-allowed"), /permission/i);
  assert.match(mapSpeechError("no-speech"), /No voice detected/i);
});
