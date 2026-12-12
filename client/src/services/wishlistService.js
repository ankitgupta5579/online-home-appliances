import api, { USE_MOCK, mockRequest } from "./api";

function mapWishlistProduct(product) {
  if (!product) return null;
  const price = Number(product.price || 0);
  const originalPrice = Number(product.originalPrice || 0);
  return {
    ...product,
    reviewCount: product.numReviews ?? product.reviewCount ?? 0,
    discount:
      originalPrice > price
        ? Math.round(((originalPrice - price) / originalPrice) * 100)
        : 0,
  };
}

export async function getWishlist() {
  if (!USE_MOCK) {
    const { data } = await api.get("/wishlist");
    const products = data?.wishlist?.products || [];
    return products.map(mapWishlistProduct).filter(Boolean);
  }
  return mockRequest(() => []);
}

export async function addToWishlist(productId) {
  if (!USE_MOCK) {
    const { data } = await api.post("/wishlist", { productId });
    const products = data?.wishlist?.products || [];
    return products.map(mapWishlistProduct).filter(Boolean);
  }
  return mockRequest(() => ({ productId, added: true }));
}

export async function removeFromWishlist(productId) {
  if (!USE_MOCK) {
    const { data } = await api.delete(`/wishlist/${productId}`);
    const products = data?.wishlist?.products || [];
    return products.map(mapWishlistProduct).filter(Boolean);
  }
  return mockRequest(() => ({ productId, removed: true }));
}
