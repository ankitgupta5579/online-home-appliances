import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { toast } from "sonner";

export const WishlistContext = createContext(null);

const WISHLIST_STORAGE_KEY = "nivaas_wishlist";

function readInitialWishlist() {
  try {
    const raw = localStorage.getItem(WISHLIST_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function WishlistProvider({ children }) {
  const [items, setItems] = useState(readInitialWishlist);

  useEffect(() => {
    try {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore storage errors
    }
  }, [items]);

  const isWishlisted = useCallback(
    (productId) => items.some((p) => p._id === productId),
    [items]
  );

  const toggleWishlist = useCallback((product) => {
    setItems((prev) => {
      const exists = prev.some((p) => p._id === product._id);
      if (exists) {
        toast.success("Removed from wishlist");
        return prev.filter((p) => p._id !== product._id);
      }
      toast.success("Saved to wishlist");
      return [product, ...prev];
    });
  }, []);

  const removeFromWishlist = useCallback((productId) => {
    setItems((prev) => prev.filter((p) => p._id !== productId));
    toast.success("Removed from wishlist");
  }, []);

  const value = {
    items,
    count: items.length,
    isWishlisted,
    toggleWishlist,
    removeFromWishlist,
  };

  return (
    <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>
  );
}

export function useWishlist() {
  const ctx = useContext(WishlistContext);
  if (!ctx) {
    throw new Error("useWishlist must be used within a WishlistProvider");
  }
  return ctx;
}
