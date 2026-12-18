
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";

import { CartContext } from "./CartContextDefinition";
import { useAuth } from "../hooks/useAuth";
import {
  FREE_DELIVERY_THRESHOLD,
  STANDARD_DELIVERY_FEE,
} from "../config/storefront";
import * as cartService from "../services/cartService";
import * as couponService from "../services/couponService";

const CART_STORAGE_KEY = "nivaas_cart";
const COUPON_STORAGE_KEY = "nivaas_cart_coupon";

function readInitialCart() {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function readInitialCoupon() {
  try {
    const raw = localStorage.getItem(COUPON_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function CartProvider({ children }) {
  const { user, isAuthenticated, isInitializing } = useAuth();
  const userId = user?._id || user?.id || user?.email || null;

  const [items, setItems] = useState(readInitialCart);
  const [appliedCoupon, setAppliedCoupon] = useState(readInitialCoupon);
  const [couponDiscount, setCouponDiscount] = useState(0);
  const [miniCartOpen, setMiniCartOpen] = useState(false);
  const [lastAddedProduct, setLastAddedProduct] = useState(null);
  const prevAuthUserRef = useRef(undefined);

  const openMiniCart = useCallback((product = null) => {
    setLastAddedProduct(product);
    setMiniCartOpen(true);
  }, []);

  const closeMiniCart = useCallback(() => {
    setMiniCartOpen(false);
  }, []);

  // Synchronize the cart when authentication or signed-in account changes.
  useEffect(() => {
    if (isInitializing) return;

    const currentUserKey = isAuthenticated && userId ? String(userId) : null;
    const prevUserKey = prevAuthUserRef.current;
    prevAuthUserRef.current = currentUserKey;
    const accountChanged =
      prevUserKey !== undefined && prevUserKey !== currentUserKey;

    let active = true;

    async function synchronizeCart() {
      if (!isAuthenticated || !userId) {
        setItems(readInitialCart());
        setAppliedCoupon(null);
        setCouponDiscount(0);
        return;
      }

      // Reset prior account's in-memory cart before loading the active user's cart
      setItems([]);
      if (accountChanged) {
        setAppliedCoupon(null);
        setCouponDiscount(0);
      }

      try {
        let remoteCart = await cartService.getCart();

        if (!active) return;

        const guestItems = readInitialCart();
        const remainingGuestItems = [];

        for (const item of guestItems) {
          try {
            remoteCart = await cartService.addToCart({
              _id: item._id,
              quantity: item.quantity,
            });
          } catch (error) {
            remainingGuestItems.push(item);
            console.error(
              `Could not migrate cart item ${item.name}:`,
              error
            );
          }
        }

        if (!active) return;

        localStorage.removeItem(CART_STORAGE_KEY);

        setItems(remoteCart.items || []);

        if (remainingGuestItems.length > 0) {
          toast.warning(
            "Some unavailable guest cart items could not be transferred and were skipped."
          );
        }
      } catch (error) {
        console.error("Cart synchronization failed:", error);
        toast.error("Unable to load your cart. Please try again.");
      }
    }

    synchronizeCart();

    return () => {
      active = false;
    };
  }, [userId, isAuthenticated, isInitializing]);

  // Save cart locally only for guest customers.
  useEffect(() => {
    if (isAuthenticated || isInitializing) return;

    try {
      localStorage.setItem(
        CART_STORAGE_KEY,
        JSON.stringify(items)
      );
    } catch (error) {
      console.error("Unable to save guest cart:", error);
    }
  }, [items, isAuthenticated, isInitializing]);

  // Persist the applied coupon.
  useEffect(() => {
    try {
      if (appliedCoupon) {
        localStorage.setItem(
          COUPON_STORAGE_KEY,
          JSON.stringify(appliedCoupon)
        );
      } else {
        localStorage.removeItem(COUPON_STORAGE_KEY);
      }
    } catch (error) {
      console.error("Unable to save coupon:", error);
    }
  }, [appliedCoupon]);

  // Calculate subtotal.
  const subtotal = useMemo(
    () =>
      items.reduce(
        (sum, item) => sum + item.price * item.quantity,
        0
      ),
    [items]
  );

  // Calculate total product savings from MRP vs selling price.
  const totalSavings = useMemo(
    () =>
      items.reduce((sum, item) => {
        const mrp = Number(item.originalPrice || 0);
        const price = Number(item.price || 0);
        if (mrp > price) {
          return sum + (mrp - price) * item.quantity;
        }
        return sum;
      }, 0),
    [items]
  );

  // Revalidate the coupon whenever the subtotal changes.
  useEffect(() => {
    let active = true;

    async function syncCoupon() {
      if (!appliedCoupon?.code || subtotal === 0) {
        setCouponDiscount(0);
        return;
      }

      // Coupon validation requires an authenticated customer.
      if (!isAuthenticated || isInitializing) {
        setCouponDiscount(0);
        return;
      }

      try {
        const res = await couponService.validateCoupon(
          appliedCoupon.code
        );

        if (!active) return;

        if (res.valid) {
          setCouponDiscount(res.discountAmount);
        } else {
          setCouponDiscount(0);
          setAppliedCoupon(null);
        }
      } catch (error) {
        if (active) {
          setCouponDiscount(0);
          setAppliedCoupon(null);
          console.error("Coupon revalidation failed:", error);
        }
      }
    }

    syncCoupon();

    return () => {
      active = false;
    };
  }, [
    appliedCoupon?.code,
    subtotal,
    isAuthenticated,
    isInitializing,
  ]);

  const itemCount = useMemo(
    () =>
      items.reduce(
        (sum, item) => sum + item.quantity,
        0
      ),
    [items]
  );

  // Add a product.
  const addItem = useCallback(
    async (product, quantity = 1, options = {}) => {
      const maxStock = product.stockQuantity ?? 10;

      if (maxStock <= 0) {
        toast.error("This appliance is currently out of stock.");
        return false;
      }

      if (isAuthenticated) {
        try {
          const cart = await cartService.addToCart({
            _id: product._id,
            quantity,
          });

          setItems(cart.items || []);
          if (!options.silent) {
            openMiniCart(product);
          } else {
            toast.success("Added to cart");
          }
          return true;
        } catch (error) {
          toast.error(
            error.response?.data?.message ||
              "Unable to add product to cart."
          );
          return false;
        }
      }

      const rawImage = product.images?.[0];
      const normalizedImage =
        typeof rawImage === "string" ? rawImage : rawImage?.url || "";
      const normalizedCategory =
        typeof product.category === "object"
          ? product.category?.name || ""
          : product.category || "";

      setItems((prev) => {
        const existing = prev.find(
          (item) => item._id === product._id
        );

        if (existing) {
          const nextQty = Math.min(
            maxStock,
            existing.quantity + quantity
          );

          return prev.map((item) =>
            item._id === product._id
              ? { ...item, quantity: nextQty }
              : item
          );
        }

        return [
          ...prev,
          {
            _id: product._id,
            name: product.name,
            brand: product.brand,
            category: normalizedCategory,
            price: product.price,
            originalPrice: product.originalPrice,
            discount: product.discount,
            image: normalizedImage,
            stockQuantity: maxStock,
            quantity: Math.min(maxStock, quantity),
          },
        ];
      });
      if (!options.silent) {
        openMiniCart(product);
      } else {
        toast.success("Added to cart");
      }
      return true;
    },
    [isAuthenticated, openMiniCart]
  );

  // Remove a product.
  const removeItem = useCallback(
    async (productId) => {
      if (isAuthenticated) {
        try {
          const cart = await cartService.removeCartItem(productId);

          setItems(cart.items || []);
          toast.success("Removed from cart");
        } catch (error) {
          toast.error(
            error.response?.data?.message ||
              "Unable to remove product."
          );
        }

        return;
      }

      setItems((prev) =>
        prev.filter((item) => item._id !== productId)
      );

      toast.success("Removed from cart");
    },
    [isAuthenticated]
  );

  // Update product quantity.
  const updateQuantity = useCallback(
    async (productId, quantity) => {
      if (quantity <= 0) {
        await removeItem(productId);
        return;
      }

      if (isAuthenticated) {
        try {
          const cart = await cartService.updateCartItem(
            productId,
            quantity
          );

          setItems(cart.items || []);
        } catch (error) {
          toast.error(
            error.response?.data?.message ||
              "Unable to update quantity."
          );
        }

        return;
      }

      setItems((prev) =>
        prev.map((item) =>
          item._id === productId
            ? {
                ...item,
                quantity: Math.min(
                  item.stockQuantity ?? 99,
                  quantity
                ),
              }
            : item
        )
      );
    },
    [isAuthenticated, removeItem]
  );

  // Clear the complete cart.
  const clearCart = useCallback(async () => {
    if (isAuthenticated) {
      try {
        await cartService.clearCart();
      } catch (error) {
        console.error("Cart remote clear failed:", error);
      }
    }

    setItems([]);
    setAppliedCoupon(null);
    setCouponDiscount(0);
    try {
      localStorage.removeItem(CART_STORAGE_KEY);
      localStorage.removeItem(COUPON_STORAGE_KEY);
    } catch {
      // Ignore storage access errors
    }
  }, [isAuthenticated]);

  // Apply a coupon (reconciling unsynced guest/local cart items if server cart is behind).
  const applyCoupon = useCallback(
    async (code) => {
      if (!isAuthenticated) {
        throw new Error("Please log in to apply a coupon.");
      }

      if (subtotal <= 0) {
        throw new Error("Add products to your cart first.");
      }

      let res;
      try {
        res = await couponService.validateCoupon(code);
      } catch (error) {
        if (/cart is empty/i.test(error?.message || "")) {
          const guestItems = readInitialCart();
          const sourceItems = guestItems.length > 0 ? guestItems : items;
          let syncedCart = await cartService.getCart();

          if ((syncedCart.items || []).length === 0 && sourceItems.length > 0) {
            for (const item of sourceItems) {
              if (!item?._id) continue;
              try {
                syncedCart = await cartService.addToCart({
                  _id: item._id,
                  quantity: item.quantity || 1,
                });
              } catch {
                // Ignore unavailable items during reconciliation
              }
            }
            localStorage.removeItem(CART_STORAGE_KEY);
          }

          setItems(syncedCart.items || []);

          if ((syncedCart.items || []).length === 0) {
            throw error;
          }

          res = await couponService.validateCoupon(code);
        } else {
          throw error;
        }
      }

      if (!res.valid) {
        throw new Error(res.message || "Invalid coupon");
      }

      setAppliedCoupon(res.coupon);
      setCouponDiscount(res.discountAmount);

      toast.success(res.message || "Coupon applied successfully");

      return res;
    },
    [subtotal, isAuthenticated, items]
  );

  // Remove an applied coupon.
  const removeCoupon = useCallback(() => {
    setAppliedCoupon(null);
    setCouponDiscount(0);
    toast.success("Coupon removed");
  }, []);

  // Match backend shipping rule: free above ₹1,000, else ₹50.
  const estimatedDelivery =
    subtotal >= FREE_DELIVERY_THRESHOLD || subtotal === 0
      ? 0
      : STANDARD_DELIVERY_FEE;

  const estimatedTotal = Math.max(
    0,
    subtotal - couponDiscount + estimatedDelivery
  );

  const value = {
    items,
    itemCount,
    subtotal,
    totalSavings,
    appliedCoupon,
    couponDiscount,
    estimatedDelivery,
    estimatedTotal,
    miniCartOpen,
    lastAddedProduct,
    openMiniCart,
    closeMiniCart,
    addItem,
    updateQuantity,
    removeItem,
    clearCart,
    applyCoupon,
    removeCoupon,
  };

  return (
    <CartContext.Provider value={value}>
      {children}
    </CartContext.Provider>
  );
}
