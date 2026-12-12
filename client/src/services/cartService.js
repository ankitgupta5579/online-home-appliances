import api, { USE_MOCK, mockRequest } from "./api";

const CART_KEY = "nivaas_cart";

// Convert the backend cart response into the frontend cart structure.
function normalizeCart(cart) {
  if (!cart) {
    return {
      items: [],
      totalItems: 0,
      subtotal: 0,
    };
  }

  const items = (cart.items || []).map((item) => {
    const product = item.product;

    const rawImage = product?.images?.[0];
    const image =
      typeof rawImage === "string"
        ? rawImage
        : rawImage?.url || "";

    const category =
      typeof product?.category === "object"
        ? product.category?.name || ""
        : "";

    const price = Number(product?.price || 0);
    const originalPrice = Number(product?.originalPrice || 0);
    const discount =
      originalPrice > price
        ? Math.round(((originalPrice - price) / originalPrice) * 100)
        : 0;

    return {
      _id: product?._id,
      name: product?.name || "Unknown product",
      brand: product?.brand || "",
      category,
      price,
      originalPrice: product?.originalPrice,
      discount,
      image,
      stockQuantity: product?.stockQuantity ?? 0,
      quantity: item.quantity,
    };
  });

  return {
    _id: cart._id,
    items,
    totalItems: cart.totalItems ?? items.reduce(
      (total, item) => total + item.quantity,
      0
    ),
    subtotal: cart.subtotal ?? items.reduce(
      (total, item) => total + item.price * item.quantity,
      0
    ),
  };
}

// Fetch the logged-in customer's cart.
export async function getCart() {
  if (!USE_MOCK) {
    const { data } = await api.get("/cart");
    return normalizeCart(data.cart);
  }

  return mockRequest(() => {
    try {
      const raw = localStorage.getItem(CART_KEY);
      const items = raw ? JSON.parse(raw) : [];

      return {
        items,
        totalItems: items.reduce((sum, item) => sum + item.quantity, 0),
        subtotal: items.reduce(
          (sum, item) => sum + item.price * item.quantity,
          0
        ),
      };
    } catch {
      return { items: [], totalItems: 0, subtotal: 0 };
    }
  });
}

// Add a product to the logged-in customer's cart.
export async function addToCart(item) {
  if (!USE_MOCK) {
    const { data } = await api.post("/cart", {
      productId: item._id || item.productId,
      quantity: item.quantity || 1,
    });

    return normalizeCart(data.cart);
  }

  return mockRequest(() => item);
}

// Update product quantity.
export async function updateCartItem(productId, quantity) {
  if (!USE_MOCK) {
    const { data } = await api.put(`/cart/${productId}`, { quantity });
    return normalizeCart(data.cart);
  }

  return mockRequest(() => ({ productId, quantity }));
}

// Remove a product.
export async function removeCartItem(productId) {
  if (!USE_MOCK) {
    const { data } = await api.delete(`/cart/${productId}`);
    return normalizeCart(data.cart);
  }

  return mockRequest(() => ({ productId, removed: true }));
}

// Clear the complete cart.
export async function clearCart() {
  if (!USE_MOCK) {
    const { data } = await api.delete("/cart");
    return data;
  }

  return mockRequest(() => ({ message: "Cart cleared successfully" }));
}
