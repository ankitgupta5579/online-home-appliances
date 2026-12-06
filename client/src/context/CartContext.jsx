import { createContext, useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import * as couponService from "../services/couponService";

export const CartContext = createContext(null);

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
  const [items, setItems] = useState(readInitialCart);
  const [appliedCoupon, setAppliedCoupon] = useState(readInitialCoupon);
  const [couponDiscount, setCouponDiscount] = useState(0);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore storage errors
    }
  }, [items]);

  useEffect(() => {
    try {
      if (appliedCoupon) {
        localStorage.setItem(COUPON_STORAGE_KEY, JSON.stringify(appliedCoupon));
      } else {
        localStorage.removeItem(COUPON_STORAGE_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }, [appliedCoupon]);

  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [items]
  );

  // Re-validate stored coupon discount when cart subtotal changes
  useEffect(() => {
    let active = true;
    async function syncCoupon() {
      if (!appliedCoupon?.code || subtotal === 0) {
        setCouponDiscount(0);
        return;
      }
      try {
        const res = await couponService.validateCoupon(appliedCoupon.code, subtotal);
        if (!active) return;
        if (res.valid) {
          setCouponDiscount(res.discountAmount);
        } else {
          setCouponDiscount(0);
          setAppliedCoupon(null);
        }
      } catch {
        if (active) setCouponDiscount(0);
      }
    }
    syncCoupon();
    return () => {
      active = false;
    };
  }, [appliedCoupon?.code, subtotal]);

  const itemCount = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items]
  );

  const addItem = useCallback((product, quantity = 1) => {
    const maxStock = product.stockQuantity ?? 99;
    if (maxStock <= 0) {
      toast.error("This appliance is currently out of stock.");
      return;
    }

    setItems((prev) => {
      const existing = prev.find((i) => i._id === product._id);
      if (existing) {
        const nextQty = Math.min(maxStock, existing.quantity + quantity);
        toast.success(`Updated quantity for ${product.name}`);
        return prev.map((i) =>
          i._id === product._id ? { ...i, quantity: nextQty } : i
        );
      }
      toast.success("Added to cart");
      return [
        ...prev,
        {
          _id: product._id,
          name: product.name,
          brand: product.brand,
          category: product.category,
          price: product.price,
          originalPrice: product.originalPrice,
          discount: product.discount,
          image: product.images?.[0] || "",
          stockQuantity: maxStock,
          quantity: Math.min(maxStock, quantity),
        },
      ];
    });
  }, []);

  const updateQuantity = useCallback((productId, quantity) => {
    if (quantity <= 0) {
      setItems((prev) => prev.filter((i) => i._id !== productId));
      return;
    }
    setItems((prev) =>
      prev.map((i) =>
        i._id === productId
          ? { ...i, quantity: Math.min(i.stockQuantity ?? 99, quantity) }
          : i
      )
    );
  }, []);

  const removeItem = useCallback((productId) => {
    setItems((prev) => prev.filter((i) => i._id !== productId));
    toast.success("Removed from cart");
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
    setAppliedCoupon(null);
    setCouponDiscount(0);
  }, []);

  const applyCoupon = useCallback(
    async (code) => {
      const res = await couponService.validateCoupon(code, subtotal);
      if (!res.valid) {
        throw new Error(res.message || "Invalid coupon");
      }
      setAppliedCoupon(res.coupon);
      setCouponDiscount(res.discountAmount);
      toast.success(res.message);
      return res;
    },
    [subtotal]
  );

  const removeCoupon = useCallback(() => {
    setAppliedCoupon(null);
    setCouponDiscount(0);
    toast.success("Coupon removed");
  }, []);

  const estimatedDelivery = subtotal >= 5000 || subtotal === 0 ? 0 : 299;
  const estimatedTotal = Math.max(0, subtotal - couponDiscount + estimatedDelivery);

  const value = {
    items,
    itemCount,
    subtotal,
    appliedCoupon,
    couponDiscount,
    estimatedDelivery,
    estimatedTotal,
    addItem,
    updateQuantity,
    removeItem,
    clearCart,
    applyCoupon,
    removeCoupon,
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
