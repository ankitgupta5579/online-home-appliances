import api from "./api";

/**
 * Create a Razorpay order using the local MongoDB order ID.
 */
export async function createPaymentOrder(orderId) {
  const { data } = await api.post("/payments/create-order", {
    orderId,
  });

  return data;
}

/**
 * Verify Razorpay payment through the backend.
 */
export async function verifyPayment(payload) {
  const { data } = await api.post("/payments/verify", payload);

  return data;
}
