export const brand = {
  name: "Nivaas",
  tagline: "Appliances for better living.",
  descriptor: "Home Appliances",
  assistantName: "Nivaas Assistant",
  assistantGreeting:
    "Hi, I'm the Nivaas Assistant. Ask me about any appliance, compare models or find the right fit for your home.",
  supportEmail: (import.meta.env?.VITE_SUPPORT_EMAIL || "").trim(),
  phone: (import.meta.env?.VITE_SUPPORT_PHONE || "").trim(),
};
