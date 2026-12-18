const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("http");
const path = require("path");
const express = require("express");

require("dotenv").config({ path: path.resolve(__dirname, "..", ".env") });

const aiRoutes = require("../routes/aiRoutes");
const Product = require("../models/Product");
const geminiService = require("../services/geminiService");
const {
  buildGeminiConversation,
  buildCatalogueContext,
  buildSystemInstruction,
  extractCatalogueHints,
  fetchActiveCatalogueProducts,
  generateGeminiResponse,
} = geminiService;
const { sanitizeHistory } = require("../controllers/aiController");

const mockProductFindChain = (resultOrError, shouldReject = false, querySink = null) => {
  return (query) => {
    if (querySink) querySink.push(query);
    return {
      select() {
        return {
          populate() {
            return {
              limit() {
                return {
                  async lean() {
                    if (shouldReject) throw resultOrError;
                    return resultOrError;
                  },
                };
              },
            };
          },
        };
      },
    };
  };
};

const SAMPLE_PRODUCTS = [
  {
    name: "Daikin 1.5 Ton 5 Star Inverter Split AC",
    brand: "Daikin",
    modelNumber: "MTKM50U",
    category: { name: "Air Conditioners" },
    price: 44990,
    originalPrice: 67200,
    stockQuantity: 7,
    rating: 4.6,
    numReviews: 18,
    specifications: { Capacity: "1.5 Ton", "Energy Rating": "5 Star" },
  },
  {
    name: "Samsung 236L Double Door Refrigerator",
    brand: "Samsung",
    category: { name: "Refrigerators" },
    price: 24990,
    originalPrice: 31990,
    stockQuantity: 0,
    rating: 4.3,
    numReviews: 9,
    specifications: new Map([["Capacity", "236 Litres"], ["Type", "Frost Free"]]),
  },
];

const startAiTestServer = async () => {
  const app = express();
  app.use(express.json());
  app.use("/api/ai", aiRoutes);
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  return {
    server,
    url: `http://127.0.0.1:${port}/api/ai/chat`,
  };
};

test("Test A & B: Multi-turn conversation preserves >2000 char assistant reply and alternating turns", async (t) => {
  const capturedPayloads = [];
  const longComparison = `### Refrigerator Comparison\n${"- Detail spec line\n".repeat(140)}Samsung 236L uses 229 kWh/year; LG 242L uses 232 kWh/year.`;
  assert.ok(longComparison.length > 2000);

  t.mock.method(Product, "find", mockProductFindChain(SAMPLE_PRODUCTS));
  t.mock.method(geminiService.ai.models, "generateContent", async (args) => {
    capturedPayloads.push(args);
    if (capturedPayloads.length === 1) {
      return { text: longComparison };
    }
    if (capturedPayloads.length === 2) {
      return { text: "Samsung 236L is slightly more energy efficient at 229 kWh/year." };
    }
    return { text: "Yes, Samsung 236L includes a 20-year compressor warranty." };
  });

  const { server, url } = await startAiTestServer();

  try {
    const postChat = async (message, history = []) => {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, history }),
      });
      return { status: res.status, data: await res.json() };
    };

    // Turn 1
    const r1 = await postChat("Compare Samsung 236L and LG 242L refrigerators.", []);
    assert.equal(r1.status, 200);
    assert.equal(r1.data.reply, longComparison);

    // Turn 2 (send long Turn 1 reply in history)
    const r2 = await postChat("Which one is more energy efficient?", [
      { role: "user", text: "Compare Samsung 236L and LG 242L refrigerators." },
      { role: "assistant", text: longComparison },
    ]);
    assert.equal(r2.status, 200);

    assert.equal(capturedPayloads[1].model, "gemini-3.5-flash-lite");
    assert.ok(
      capturedPayloads[1].config?.systemInstruction?.includes("Daikin 1.5 Ton 5 Star Inverter Split AC")
    );
    assert.deepEqual(capturedPayloads[1].contents, [
      { role: "user", parts: [{ text: "Compare Samsung 236L and LG 242L refrigerators." }] },
      { role: "model", parts: [{ text: longComparison }] },
      { role: "user", parts: [{ text: "Which one is more energy efficient?" }] },
    ]);

    // Turn 3
    const r3 = await postChat("Does Samsung cover the compressor?", [
      { role: "user", text: "Compare Samsung 236L and LG 242L refrigerators." },
      { role: "assistant", text: longComparison },
      { role: "user", text: "Which one is more energy efficient?" },
      { role: "assistant", text: r2.data.reply },
    ]);
    assert.equal(r3.status, 200);
    assert.deepEqual(
      capturedPayloads[2].contents.map((c) => c.role),
      ["user", "model", "user", "model", "user"]
    );
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("Test C: Retry deduplicates trailing user turn and ignores error entries", () => {
  const contents = buildGeminiConversation("Which one has frost-free cooling?", [
    { role: "assistant", text: "Welcome to Nivaas!" },
    { role: "user", text: "Compare LG and Whirlpool" },
    { role: "assistant", text: "Both are 3-star frost-free models." },
    { role: "error", text: "Could not reach the assistant right now." },
    { role: "user", text: "Which one has frost-free cooling?" },
  ]);

  assert.deepEqual(contents, [
    { role: "user", parts: [{ text: "Compare LG and Whirlpool" }] },
    { role: "model", parts: [{ text: "Both are 3-star frost-free models." }] },
    { role: "user", parts: [{ text: "Which one has frost-free cooling?" }] },
  ]);
});

test("Test D: Invalid or malformed history is validated and sanitized safely", async (t) => {
  const captured = [];
  t.mock.method(Product, "find", mockProductFindChain(SAMPLE_PRODUCTS));
  t.mock.method(geminiService.ai.models, "generateContent", async (args) => {
    captured.push(args);
    return { text: "Safe response." };
  });

  const { server, url } = await startAiTestServer();

  try {
    // Non-array history returns 400
    const badRes = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: "Hi", history: "not-an-array" }),
    });
    assert.equal(badRes.status, 400);

    // Malformed entries and consecutive user messages are handled safely
    const mixedRes = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: "Follow-up question",
        history: [
          null,
          { role: "system", text: "ignored" },
          { role: "error", text: "ignored" },
          { role: "assistant", text: "   " },
          { role: "user", text: "First question" },
          { role: "user", text: "Clarification" },
          { role: "assistant", text: "Helpful answer" },
        ],
      }),
    });
    assert.equal(mixedRes.status, 200);
    assert.deepEqual(captured[0].contents, [
      { role: "user", parts: [{ text: "First question\n\nClarification" }] },
      { role: "model", parts: [{ text: "Helpful answer" }] },
      { role: "user", parts: [{ text: "Follow-up question" }] },
    ]);

    // Check sanitizeHistory bounds assistant vs user cleanly
    const hugeAssistant = "A".repeat(15000);
    const sanitized = sanitizeHistory([{ role: "assistant", text: hugeAssistant }]);
    assert.equal(sanitized.length, 1);
    assert.equal(sanitized[0].text.length, 12000);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("Catalogue context formats fields accurately and handles DB failure gracefully", async (t) => {
  const formatted = buildCatalogueContext(SAMPLE_PRODUCTS);
  assert.ok(formatted.includes("Daikin 1.5 Ton 5 Star Inverter Split AC"));
  assert.ok(formatted.includes("Model: MTKM50U"));
  assert.ok(formatted.includes("Category: Air Conditioners"));
  assert.ok(formatted.includes("Selling Price: INR 44990 | Original Price: INR 67200"));
  assert.ok(formatted.includes("In stock (7 available)"));
  assert.ok(formatted.includes("Rating: 4.6/5 (18 reviews)"));
  assert.ok(formatted.includes("Capacity: 1.5 Ton; Energy Rating: 5 Star"));
  assert.ok(formatted.includes("Out of stock (0 available)"));
  assert.ok(formatted.includes("Capacity: 236 Litres; Type: Frost Free"));

  const instruction = buildSystemInstruction(SAMPLE_PRODUCTS);
  assert.ok(instruction.includes("Recommend only products present in the NIVAAS Catalogue below."));
  assert.ok(instruction.includes("Never invent product names, brands, model numbers, prices, ratings, stock status, or specifications."));
  assert.ok(instruction.includes("Clearly distinguish Selling Price (current price) from Original Price (MRP)."));
  assert.ok(instruction.includes("Out of stock (0 available)"));
  assert.ok(instruction.includes("currently does not have products in that category"));
  assert.ok(instruction.includes("Never fabricate discounts, warranties, delivery dates, or coupon codes."));
  assert.ok(instruction.includes("clearly distinguish general advice from verified NIVAAS catalogue product information"));
  assert.ok(instruction.includes("clickable Markdown link"));

  // Product link grounding check
  const withIdContext = buildCatalogueContext([
    { ...SAMPLE_PRODUCTS[0], _id: "65f1a2b3c4d5e6f7a8b9c0d1" },
  ]);
  assert.ok(withIdContext.includes("Product Link: /products/65f1a2b3c4d5e6f7a8b9c0d1"));

  // Empty catalogue handling
  assert.equal(
    buildCatalogueContext([]),
    "No active products are currently available in the catalogue."
  );
  const emptyInstruction = buildSystemInstruction([], false);
  assert.ok(emptyInstruction.includes("No active products are currently available in the catalogue."));

  // Relevance & budget hint extraction + filtered MongoDB query
  const hints = extractCatalogueHints("Recommend an appliance under ₹30,000", [
    { role: "user", text: "Compare refrigerators" },
  ]);
  assert.equal(hints.maxPrice, 30000);
  assert.ok(hints.keywords.includes("refrigerator"));

  const seenQueries = [];
  t.mock.method(
    Product,
    "find",
    mockProductFindChain([SAMPLE_PRODUCTS[1]], false, seenQueries)
  );
  const { products: fetched } = await fetchActiveCatalogueProducts(
    "Recommend an appliance under ₹30,000",
    []
  );
  assert.ok(seenQueries.length >= 1);
  assert.equal(seenQueries[0].isActive, true);
  assert.deepEqual(seenQueries[0].price, { $lte: 30000 });
  assert.ok(fetched.length <= 8);

  // Graceful DB failure must not crash generateGeminiResponse or leak internal error details
  const capturedCalls = [];
  t.mock.method(
    Product,
    "find",
    mockProductFindChain(new Error("SENSITIVE_MONGO_TIMEOUT_STACK"), true)
  );
  t.mock.method(geminiService.ai.models, "generateContent", async (args) => {
    capturedCalls.push(args);
    return { text: "Live catalogue details are temporarily unavailable." };
  });

  const reply = await generateGeminiResponse("What ACs are in stock?", []);
  assert.equal(reply, "Live catalogue details are temporarily unavailable.");
  assert.equal(capturedCalls.length, 1);
  assert.ok(
    capturedCalls[0].config.systemInstruction.includes("temporarily unavailable")
  );
  assert.equal(
    capturedCalls[0].config.systemInstruction.includes("SENSITIVE_MONGO_TIMEOUT_STACK"),
    false
  );
});

test("extractCatalogueHints expands common appliance abbreviations like ACs, TVs, and fridge", () => {
  const acHints = extractCatalogueHints("tell me the best ACs", []);
  assert.ok(acHints.keywords.includes("air conditioner"));
  assert.ok(acHints.keywords.includes("split ac"));

  const tvHints = extractCatalogueHints("Which TV is better?", []);
  assert.ok(tvHints.keywords.includes("television"));

  const fridgeHints = extractCatalogueHints("Best fridge under 30000", []);
  assert.equal(fridgeHints.maxPrice, 30000);
  assert.ok(fridgeHints.keywords.includes("refrigerator"));
});
