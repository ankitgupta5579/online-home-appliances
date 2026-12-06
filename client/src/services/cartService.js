import api, { USE_MOCK, mockRequest } from "./api";

const CART_KEY = "nivaas_cart";

export async function getCart() {
  if (!USE_MOCK) {
    const { data } = await api.get("/cart");
    return data;
  }
  return mockRequest(() => {
    try {
      const raw = localStorage.getItem(CART_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
}

export async function addToCart(item) {
  if (!USE_MOCK) {
    const { data } = await api.post("/cart", {
      productId: item._id || item.productId,
      quantity: item.quantity || 1,
    });
    return data;
  }
  return mockRequest(() => item);
}

export async function updateCartItem(itemId, quantity) {
  if (!USE_MOCK) {
    const { data } = await api.put(`/cart/${itemId}`, { quantity });
    return data;
  }
  return mockRequest(() => ({ itemId, quantity }));
}

export async function removeCartItem(itemId) {
  if (!USE_MOCK) {
    const { data } = await api.delete(`/cart/${itemId}`);
    return data;
  }
  return mockRequest(() => ({ itemId, removed: true }));
}
