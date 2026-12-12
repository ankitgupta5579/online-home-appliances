require("dotenv").config();

const {
  generateGeminiResponse,
} = require("./services/geminiService");

const testGemini = async () => {
  try {
    const answer = await generateGeminiResponse(
      "Reply with exactly: Hello from NIVAAS AI!"
    );

    console.log("Gemini response:", answer);
  } catch (error) {
    console.error("Gemini test failed:", error.message);
    process.exitCode = 1;
  }
};

testGemini();
