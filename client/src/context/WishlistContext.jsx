import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { WishlistContext } from "./WishlistContextDefinition";
import { useAuth } from "../hooks/useAuth";
import { USE_MOCK } from "../services/api";
import * as wishlistService from "../services/wishlistService";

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
  const { user, isAuthenticated, isInitializing } = useAuth();
  const userId = user?._id || user?.id || user?.email || null;
  const [items, setItems] = useState(readInitialWishlist);

  // Sync wishlist with backend when user authenticates or switches accounts
  useEffect(() => {
    if (isInitializing || USE_MOCK) return;

    let active = true;

    async function synchronizeWishlist() {
      if (!isAuthenticated || !userId) {
        setItems(readInitialWishlist());
        return;
      }

      setItems([]);

      try {
        let remoteProducts = await wishlistService.getWishlist();
        if (!active) return;

        const guestItems = readInitialWishlist();
        for (const guestItem of guestItems) {
          if (!guestItem?._id) continue;
          const alreadyOnServer = remoteProducts.some(
            (p) => p._id === guestItem._id
          );
          if (!alreadyOnServer) {
            try {
              remoteProducts = await wishlistService.addToWishlist(
                guestItem._id
              );
            } catch {
              // Ignore unavailable or duplicate guest items during sync
            }
          }
        }

        if (!active) return;
        localStorage.removeItem(WISHLIST_STORAGE_KEY);
        setItems(remoteProducts);
      } catch (error) {
        console.error("Wishlist synchronization failed:", error);
      }
    }

    synchronizeWishlist();

    return () => {
      active = false;
    };
  }, [userId, isAuthenticated, isInitializing]);

  // Persist wishlist locally for guest shoppers (or mock mode)
  useEffect(() => {
    if ((isAuthenticated && !USE_MOCK) || isInitializing) return;

    try {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore storage errors
    }
  }, [items, isAuthenticated, isInitializing]);

  const isWishlisted = useCallback(
    (productId) => items.some((p) => p._id === productId),
    [items]
  );

  const toggleWishlist = useCallback(
    async (product) => {
      if (!product?._id) return;

      const exists = items.some((p) => p._id === product._id);

      if (isAuthenticated && !USE_MOCK) {
        try {
          const updated = exists
            ? await wishlistService.removeFromWishlist(product._id)
            : await wishlistService.addToWishlist(product._id);
          setItems(updated);
          toast.success(
            exists ? "Removed from wishlist" : "Saved to wishlist"
          );
        } catch (error) {
          toast.error(
            error.response?.data?.message ||
              "Could not update wishlist."
          );
        }
        return;
      }

      setItems((prev) => {
        const already = prev.some((p) => p._id === product._id);
        if (already) {
          toast.success("Removed from wishlist");
          return prev.filter((p) => p._id !== product._id);
        }
        toast.success("Saved to wishlist");
        return [product, ...prev];
      });
    },
    [isAuthenticated, items]
  );

  const removeFromWishlist = useCallback(
    async (productId) => {
      if (isAuthenticated && !USE_MOCK) {
        try {
          const updated = await wishlistService.removeFromWishlist(productId);
          setItems(updated);
          toast.success("Removed from wishlist");
        } catch (error) {
          toast.error(
            error.response?.data?.message ||
              "Could not remove item from wishlist."
          );
        }
        return;
      }

      setItems((prev) => prev.filter((p) => p._id !== productId));
      toast.success("Removed from wishlist");
    },
    [isAuthenticated]
  );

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
