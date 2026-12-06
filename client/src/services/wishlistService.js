import api, { USE_MOCK, mockRequest } from "./api";

export async function getWishlist() {
  if (!USE_MOCK) {
    const { data } = await api.get("/wishlist");
    return data;
  }
  return mockRequest(() => []);
}

export async function addToWishlist(productId) {
  if (!USE_MOCK) {
    const { data } = await api.post("/wishlist", { productId });
    return data;
  }
  return mockRequest(() => ({ productId, added: true }));
}

export async function removeFromWishlist(productId) {
  if (!USE_MOCK) {
    const { data } = await api.delete(`/wishlist/${productId}`);
    return data;
  }
  return mockRequest(() => ({ productId, removed: true }));
}
