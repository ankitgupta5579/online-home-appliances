import api, { USE_MOCK, mockRequest } from "./api";

export async function subscribeNewsletter(email, source = "homepage") {
  if (!USE_MOCK) {
    const { data } = await api.post("/newsletter/subscribe", {
      email: String(email || "").trim().toLowerCase(),
      source,
    });
    return data;
  }

  return mockRequest(() => ({
    message: `Subscribed ${email} to Nivaas updates.`,
  }));
}

export async function verifyUnsubscribeToken(token) {
  if (!USE_MOCK) {
    const { data } = await api.get("/newsletter/unsubscribe/verify", {
      params: { token },
    });
    return data;
  }

  return mockRequest(() => ({
    valid: Boolean(token && token.length >= 20),
    maskedEmail: "c***@nivaas.example",
  }));
}

export async function unsubscribeNewsletter(token) {
  if (!USE_MOCK) {
    const { data } = await api.post("/newsletter/unsubscribe", {
      token,
    });
    return data;
  }

  return mockRequest(() => ({
    message: "You have been unsubscribed from Nivaas updates.",
  }));
}
