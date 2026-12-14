
const { GoogleGenAI } = require("@google/genai");
const Product = require("../models/Product");
const Category = require("../models/Category");

// Initialize Gemini client
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});

const MAX_GEMINI_HISTORY = 10;
const CATALOGUE_LIMIT = 8;

const SEARCH_STOPWORDS = new Set([
  "the", "and", "for", "with", "that", "this", "what", "which", "have",
  "has", "are", "you", "can", "available", "under", "below", "between",
  "compare", "cheaper", "best", "good", "recommend", "tell", "about",
  "nivaas", "appliance", "appliances", "product", "products", "does",
  "one", "two", "more", "than", "price", "stock", "its", "warranty",
]);

const escapeRegex = (value) =>
  String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Extract simple search keywords and optional budget ceiling from current prompt + recent turns
const extractCatalogueHints = (prompt = "", history = []) => {
  const recentUserTexts = (Array.isArray(history) ? history : [])
    .filter((item) => item?.role === "user" && typeof item.text === "string")
    .slice(-2)
    .map((item) => item.text);

  const combined = `${recentUserTexts.join(" ")} ${String(prompt || "")}`.trim();

  const keywords = [];
  const tokens = combined.toLowerCase().match(/[a-z0-9]{3,}/g) || [];
  for (const raw of tokens) {
    const normalized = raw.length > 4 && raw.endsWith("s") ? raw.slice(0, -1) : raw;
    if (SEARCH_STOPWORDS.has(raw) || SEARCH_STOPWORDS.has(normalized)) continue;
    if (/^\d+$/.test(raw)) continue;
    if (!keywords.includes(normalized)) {
      keywords.push(normalized);
    }
    if (keywords.length >= 6) break;
  }

  let maxPrice = null;
  const budgetMatch = combined.match(
    /(?:under|below|less than|upto|up to|within)\s*(?:rs\.?|inr|₹)?\s*([\d,]+)/i
  );
  if (budgetMatch) {
    const parsed = Number(budgetMatch[1].replace(/,/g, ""));
    if (Number.isFinite(parsed) && parsed > 0) {
      maxPrice = parsed;
    }
  }

  return { keywords, maxPrice };
};

// Convert Mongoose Map or plain specifications object into readable key/value text
const formatSpecifications = (specs) => {
  if (!specs) return "";
  const entries =
    specs instanceof Map
      ? Array.from(specs.entries())
      : typeof specs === "object" && !Array.isArray(specs)
        ? Object.entries(specs)
        : [];

  return entries
    .filter(([key, val]) => key && val !== undefined && val !== null && String(val).trim())
    .slice(0, 8)
    .map(([key, val]) => `${String(key).trim()}: ${String(val).trim()}`)
    .join("; ");
};

// Format active MongoDB products into a compact, factual catalogue summary
const buildCatalogueContext = (products = []) => {
  if (!Array.isArray(products) || products.length === 0) {
    return "No active products are currently available in the catalogue.";
  }

  return products
    .map((product, index) => {
      const categoryName = product.category?.name || "Uncategorized";
      const modelPart = product.modelNumber ? ` | Model: ${product.modelNumber}` : "";
      const stockQty = Number(product.stockQuantity ?? 0);
      const stockText =
        stockQty > 0 ? `In stock (${stockQty} available)` : "Out of stock (0 available)";
      const rating = Number(product.rating ?? 0);
      const numReviews = Number(product.numReviews ?? 0);
      const specsText = formatSpecifications(product.specifications);

      return [
        `${index + 1}. ${product.name}`,
        `Brand: ${product.brand}${modelPart}`,
        `Category: ${categoryName}`,
        `Selling Price: INR ${product.price} | Original Price: INR ${product.originalPrice}`,
        `Stock: ${stockText}`,
        `Rating: ${rating}/5 (${numReviews} reviews)`,
        specsText ? `Specifications: ${specsText}` : "Specifications: Not listed",
      ].join(" | ");
    })
    .join("\n");
};

// Build clear grounding rules for Gemini using real store products
const buildSystemInstruction = (products = [], catalogueUnavailable = false) => {
  const catalogueText = catalogueUnavailable
    ? "The live product catalogue is temporarily unavailable."
    : buildCatalogueContext(products);

  return [
    "You are the NIVAAS Home Appliances shopping assistant.",
    "Follow these rules strictly:",
    "- Recommend only products present in the NIVAAS Catalogue below.",
    "- Never invent product names, brands, model numbers, prices, ratings, stock status, or specifications.",
    "- Clearly distinguish Selling Price (current price) from Original Price (MRP).",
    "- Never claim an out-of-stock product (Out of stock (0 available)) is available to buy.",
    "- If a requested product category has no matching products in the catalogue, honestly explain that NIVAAS currently does not have products in that category.",
    "- If a requested specification or detail is missing from the catalogue, state clearly that it is unavailable rather than guessing.",
    "- Never fabricate discounts, warranties, delivery dates, or coupon codes.",
    "- General appliance knowledge is allowed (such as explaining inverter technology or energy ratings), but clearly distinguish general advice from verified NIVAAS catalogue product information.",
    "",
    "NIVAAS Catalogue:",
    catalogueText,
  ].join("\n");
};

const CATALOGUE_SELECT =
  "name brand modelNumber price originalPrice stockQuantity category specifications rating numReviews";

// Fetch up to 8 active products safely from MongoDB, prioritizing prompt relevance
const fetchActiveCatalogueProducts = async (prompt = "", history = []) => {
  try {
    const { keywords, maxPrice } = extractCatalogueHints(prompt, history);
    const hasFilter = keywords.length > 0 || maxPrice !== null;

    let products = [];

    if (hasFilter) {
      const relevantQuery = { isActive: true };
      if (maxPrice !== null) {
        relevantQuery.price = { $lte: maxPrice };
      }
      if (keywords.length > 0) {
        const keywordPattern = keywords.map(escapeRegex).join("|");
        const keywordRegex = new RegExp(keywordPattern, "i");
        let matchingCategoryIds = [];
        try {
          if (Category.db?.readyState === 1) {
            const matchingCategories = await Category.find({
              isActive: true,
              $or: [{ name: keywordRegex }, { slug: keywordRegex }],
            })
              .select("_id")
              .lean();
            matchingCategoryIds = Array.isArray(matchingCategories)
              ? matchingCategories.map((c) => c._id).filter(Boolean)
              : [];
          }
        } catch {
          matchingCategoryIds = [];
        }

        relevantQuery.$or = [
          { name: keywordRegex },
          { brand: keywordRegex },
          { modelNumber: keywordRegex },
          { description: keywordRegex },
          ...(matchingCategoryIds.length > 0
            ? [{ category: { $in: matchingCategoryIds } }]
            : []),
        ];
      }

      const matched = await Product.find(relevantQuery)
        .select(CATALOGUE_SELECT)
        .populate("category", "name")
        .limit(CATALOGUE_LIMIT)
        .lean();

      products = Array.isArray(matched) ? matched : [];
    }

    if (products.length < CATALOGUE_LIMIT) {
      const seenIds = products.map((p) => p._id).filter(Boolean);
      const fallbackQuery =
        seenIds.length > 0
          ? { isActive: true, _id: { $nin: seenIds } }
          : { isActive: true };

      const remaining = await Product.find(fallbackQuery)
        .select(CATALOGUE_SELECT)
        .populate("category", "name")
        .limit(CATALOGUE_LIMIT - products.length)
        .lean();

      if (Array.isArray(remaining)) {
        products = [...products, ...remaining].slice(0, CATALOGUE_LIMIT);
      }
    }

    return { products, failed: false };
  } catch (error) {
    console.error("Catalogue context fetch failed:", error.message);
    return { products: [], failed: true };
  }
};

// Build valid alternating Gemini turns (user -> model -> user -> ...)
const buildGeminiConversation = (prompt, history = []) => {
  const cleanPrompt = typeof prompt === "string" ? prompt.trim() : "";

  const mappedHistory = (Array.isArray(history) ? history : [])
    .filter(
      (item) =>
        item &&
        ["user", "assistant"].includes(item.role) &&
        typeof item.text === "string" &&
        item.text.trim().length > 0
    )
    .map((item) => ({
      role: item.role === "assistant" ? "model" : "user",
      text: item.text.trim(),
    }));

  // Remove any initial UI welcome greeting before the first customer message
  if (mappedHistory[0]?.role === "model") {
    mappedHistory.shift();
  }

  // Combine consecutive same-role messages safely instead of dropping history
  const alternating = [];
  for (const item of mappedHistory) {
    const prev = alternating[alternating.length - 1];
    if (prev && prev.role === item.role) {
      if (prev.text !== item.text) {
        prev.text = `${prev.text}\n\n${item.text}`;
      }
    } else {
      alternating.push({ role: item.role, text: item.text });
    }
  }

  // Keep recent completed turns while ensuring conversation never starts with "model"
  const recent = alternating.slice(-MAX_GEMINI_HISTORY);
  if (recent[0]?.role === "model") {
    recent.shift();
  }

  // Avoid sending the current prompt twice if it already appears at the end
  const lastTurn = recent[recent.length - 1];
  if (lastTurn && lastTurn.role === "user") {
    if (lastTurn.text === cleanPrompt) {
      lastTurn.text = cleanPrompt;
    } else {
      lastTurn.text = `${lastTurn.text}\n\n${cleanPrompt}`;
    }
  } else {
    recent.push({ role: "user", text: cleanPrompt });
  }

  return recent.map((turn) => ({
    role: turn.role,
    parts: [{ text: turn.text }],
  }));
};

// Generate an AI response using conversation history and grounded catalogue context
const generateGeminiResponse = async (prompt, history = []) => {
  const conversationHistory = buildGeminiConversation(prompt, history);
  const { products, failed } = await fetchActiveCatalogueProducts(prompt, history);
  const systemInstruction = buildSystemInstruction(products, failed);

  // Send conversation history and grounded product catalogue to Gemini
  const response = await ai.models.generateContent({
    model: "gemini-3.5-flash-lite",
    config: {
      systemInstruction,
    },
    contents: conversationHistory,
  });

  const replyText = typeof response?.text === "string" ? response.text.trim() : "";
  if (!replyText) {
    throw new Error("Empty response received from Gemini");
  }

  return replyText;
};

module.exports = {
  ai,
  buildGeminiConversation,
  buildCatalogueContext,
  buildSystemInstruction,
  extractCatalogueHints,
  fetchActiveCatalogueProducts,
  generateGeminiResponse,
};
