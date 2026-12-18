/**
 * Browser-native Web Speech API helpers for Nivaas Assistant (zero paid APIs).
 */

export function getSpeechRecognitionConstructor() {
  if (typeof window === "undefined") return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

export function supportsSpeechSynthesis() {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof window.SpeechSynthesisUtterance === "function"
  );
}

export function cleanSpeechText(markdownText = "") {
  if (typeof markdownText !== "string") return "";

  return markdownText
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/^\s*[-*+]\s+/gm, "")
    .replace(/[*_~>#]+/g, " ")
    .replace(/₹\s*([\d,]+)/g, "$1 rupees")
    .replace(/\bINR\s*([\d,]+)/gi, "$1 rupees")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 700);
}

export function mapSpeechError(errorCode = "") {
  switch (errorCode) {
    case "not-allowed":
    case "service-not-allowed":
      return "Microphone permission was denied. Allow mic access in your browser settings.";
    case "no-speech":
      return "No voice detected. Tap the microphone and try speaking clearly.";
    case "audio-capture":
      return "No working microphone was detected on this device.";
    case "network":
      return "Browser speech recognition needs an internet connection.";
    default:
      return "Voice input could not complete. Please type or try again.";
  }
}
