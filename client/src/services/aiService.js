import api, { USE_MOCK, mockRequest } from "./api";
import { mockProducts } from "../data/mockProducts";
import { formatCurrency } from "../utils/formatCurrency";

/**
 * Sends a prompt to the backend AI chat endpoint (/api/ai/chat).
 * Security rule: No AI provider keys exist anywhere in the frontend.
 */
export async function sendChatMessage(message, history = []) {
  if (!USE_MOCK) {
    const { data } = await api.post("/ai/chat", { message, history });
    return data;
  }

  return mockRequest(() => {
    const q = (message || "").toLowerCase();

    if (q.includes("fridge") || q.includes("refrigerator") || q.includes("cooling")) {
      const picks = mockProducts
        .filter((p) => p.category === "Refrigerators")
        .slice(0, 2)
        .map((p) => `• ${p.name} (${formatCurrency(p.price)})`)
        .join("\n");
      return {
        reply: `For energy-efficient cooling, these double-door and convertible models are customer favourites:\n\n${picks}\n\nLet me know your family size or kitchen dimensions and I can narrow it down.`,
      };
    }

    if (q.includes("wash") || q.includes("laundry")) {
      const picks = mockProducts
        .filter((p) => p.category === "Washing Machines")
        .slice(0, 2)
        .map((p) => `• ${p.name} (${formatCurrency(p.price)})`)
        .join("\n");
      return {
        reply: `Front-load inverter washers save water and protect delicate fabrics. Two standout options:\n\n${picks}`,
      };
    }

    if (q.includes("ac") || q.includes("air conditioner") || q.includes("summer")) {
      const picks = mockProducts
        .filter((p) => p.category === "Air Conditioners")
        .slice(0, 2)
        .map((p) => `• ${p.name} (${formatCurrency(p.price)})`)
        .join("\n");
      return {
        reply: `For rooms between 130–180 sq ft, a 1.5 Ton 5-Star Inverter Split AC gives the best balance of fast cooling and lower power bills:\n\n${picks}`,
      };
    }

    if (q.includes("coupon") || q.includes("offer") || q.includes("discount")) {
      return {
        reply:
          "You can apply WELCOME2000 (₹2,000 off above ₹25,000), NIVAAS1500 (₹1,500 off above ₹15,000), or FESTIVE5 (5% off above ₹10,000) directly in your cart or at checkout.",
      };
    }

    if (q.includes("delivery") || q.includes("warranty") || q.includes("install")) {
      return {
        reply:
          "Orders above ₹1,000 qualify for complimentary doorstep delivery across serviceable PIN codes (₹50 otherwise), with brand-authorised installation scheduled within 24–48 hours of delivery.",
      };
    }

    return {
      reply:
        "I can help you compare appliances by room size, star rating, or budget. Try asking about 5-star inverter ACs, front-load washing machines, dishwashers, or active coupon codes.",
    };
  });
}
