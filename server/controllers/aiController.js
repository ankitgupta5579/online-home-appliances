
const {
  generateGeminiResponse,
  generateAnalyticsSummary,
} = require("../services/geminiService");

const MAX_USER_TEXT_LENGTH = 2000;
const MAX_ASSISTANT_TEXT_LENGTH = 12000;
const MAX_HISTORY_ITEMS = 10;

// Sanitize incoming chat history without dropping long Gemini replies
const sanitizeHistory = (history) => {
  return history
    .filter(
      (item) =>
        item &&
        ["user", "assistant"].includes(item.role) &&
        typeof item.text === "string" &&
        item.text.trim().length > 0
    )
    .map((item) => {
      const trimmed = item.text.trim();
      const limit =
        item.role === "assistant"
          ? MAX_ASSISTANT_TEXT_LENGTH
          : MAX_USER_TEXT_LENGTH;

      return {
        role: item.role,
        text: trimmed.length > limit ? trimmed.slice(0, limit) : trimmed,
      };
    })
    .slice(-MAX_HISTORY_ITEMS);
};

// Handle customer chatbot messages
const chatWithAI = async (req, res) => {
  try {
    const { message, history = [] } = req.body || {};

    // Validate the message
    if (
      typeof message !== "string" ||
      !message.trim()
    ) {
      return res.status(400).json({
        message: "Please enter a valid message.",
      });
    }

    // Limit customer prompt length
    if (message.length > MAX_USER_TEXT_LENGTH) {
      return res.status(400).json({
        message: "Message cannot exceed 2000 characters.",
      });
    }

    // Validate conversation history
    if (!Array.isArray(history)) {
      return res.status(400).json({
        message: "Invalid conversation history.",
      });
    }

    const validHistory = sanitizeHistory(history);

    // Generate response using Gemini
    const reply = await generateGeminiResponse(
      message.trim(),
      validHistory
    );

    return res.status(200).json({
      success: true,
      reply,
    });

  } catch (error) {
    console.error("AI chat error:", error.message);

    return res.status(502).json({
      success: false,
      message: "AI assistant is temporarily unavailable. Please try again.",
    });
  }
};

// Handle admin sales analytics executive summary
const summarizeAnalytics = async (req, res) => {
  try {
    const { analytics, range = "180d" } = req.body || {};

    if (
      !analytics ||
      typeof analytics !== "object" ||
      Array.isArray(analytics)
    ) {
      return res.status(400).json({
        message: "Valid analytics metrics are required.",
      });
    }

    const safeRange = ["30d", "90d", "180d"].includes(range) ? range : "180d";
    const summary = await generateAnalyticsSummary(analytics, safeRange);

    return res.status(200).json({
      success: true,
      summary,
      range: safeRange,
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("AI analytics summary error:", error.message);

    return res.status(502).json({
      success: false,
      message: "AI analytics summary is temporarily unavailable. Please try again.",
    });
  }
};

module.exports = {
  chatWithAI,
  summarizeAnalytics,
  sanitizeHistory,
};
