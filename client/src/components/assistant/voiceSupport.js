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

export function selectNaturalVoice(voices = []) {
  if (!Array.isArray(voices) || voices.length === 0) return null;

  const scoreVoice = (voice) => {
    const name = String(voice?.name || "").toLowerCase();
    const lang = String(voice?.lang || "").toLowerCase();
    let score = 0;

    if (lang.startsWith("en-in")) score += 40;
    else if (lang.startsWith("en-gb") || lang.startsWith("en-us")) score += 30;
    else if (lang.startsWith("en")) score += 20;
    else return -1;

    // Prefer Edge "Online (Natural)" and Chrome "Google" neural voices over local robotic voices
    if (name.includes("natural")) score += 60;
    if (name.includes("online")) score += 40;
    if (name.includes("google")) score += 50;
    if (name.includes("neerja") || name.includes("prabhat")) score += 35;
    if (name.includes("aria") || name.includes("jenny") || name.includes("sonia")) score += 25;
    if (voice?.localService === false) score += 20;

    return score;
  };

  let best = null;
  let bestScore = -1;
  for (const voice of voices) {
    const s = scoreVoice(voice);
    if (s > bestScore) {
      bestScore = s;
      best = voice;
    }
  }
  return best;
}

export function cleanSpeechText(markdownText = "") {
  if (typeof markdownText !== "string") return "";

  const normalized = markdownText
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/^\s*[-*+]\s+/gm, "")
    .replace(/[*_~>#|]+/g, " ")
    .replace(/\bNIVAAS\b/gi, "Niwaas")
    .replace(/(\d+(?:\.\d+)?)\s*\/\s*5\b/g, "$1 out of 5")
    .replace(/₹\s*([\d,]+)/g, "$1 rupees")
    .replace(/\bINR\s*([\d,]+)/gi, "$1 rupees")
    .replace(/\s+/g, " ")
    .trim();

  if (normalized.length <= 360) {
    return normalized;
  }

  const cut = normalized.slice(0, 360);
  const lastPeriod = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
  return lastPeriod > 120 ? cut.slice(0, lastPeriod + 1).trim() : `${cut.trim()}...`;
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
