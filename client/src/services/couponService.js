import api, { USE_MOCK, mockRequest } from "./api";
import { mockCoupons } from "../data/mockCoupons";

let couponsStore = [...mockCoupons];

export async function validateCoupon(code, subtotal) {
  if (!USE_MOCK) {
    const { data } = await api.post("/coupons/validate", { code, subtotal });
    return data;
  }

  return mockRequest(() => {
    const normalized = (code || "").trim().toUpperCase();
    const coupon = couponsStore.find((c) => c.code === normalized);

    if (!coupon) {
      return { valid: false, discountAmount: 0, message: "Coupon code not found." };
    }
    if (!coupon.isActive) {
      return { valid: false, discountAmount: 0, message: "This coupon is no longer active." };
    }
    if (new Date(coupon.expiresAt) < new Date()) {
      return { valid: false, discountAmount: 0, message: "This coupon has expired." };
    }
    if (subtotal < coupon.minOrderAmount) {
      return {
        valid: false,
        discountAmount: 0,
        message: `Minimum order of ₹${coupon.minOrderAmount.toLocaleString("en-IN")} required.`,
      };
    }

    let discountAmount =
      coupon.discountType === "percent"
        ? Math.round((subtotal * coupon.value) / 100)
        : coupon.value;

    if (coupon.maxDiscount && discountAmount > coupon.maxDiscount) {
      discountAmount = coupon.maxDiscount;
    }

    return {
      valid: true,
      coupon,
      discountAmount,
      message: `Coupon ${coupon.code} applied.`,
    };
  });
}

export async function getCoupons() {
  if (!USE_MOCK) {
    const { data } = await api.get("/coupons");
    return data;
  }
  return mockRequest(() => [...couponsStore]);
}

export async function createCoupon(payload) {
  if (!USE_MOCK) {
    const { data } = await api.post("/coupons", payload);
    return data;
  }
  return mockRequest(() => {
    const created = {
      _id: `coup-${Date.now()}`,
      usageCount: 0,
      ...payload,
      code: payload.code.trim().toUpperCase(),
    };
    couponsStore = [created, ...couponsStore];
    return created;
  });
}

export async function updateCoupon(id, payload) {
  if (!USE_MOCK) {
    const { data } = await api.put(`/coupons/${id}`, payload);
    return data;
  }
  return mockRequest(() => {
    const idx = couponsStore.findIndex((c) => c._id === id);
    if (idx === -1) throw new Error("Coupon not found");
    couponsStore[idx] = { ...couponsStore[idx], ...payload };
    return couponsStore[idx];
  });
}

export async function deleteCoupon(id) {
  if (!USE_MOCK) {
    const { data } = await api.delete(`/coupons/${id}`);
    return data;
  }
  return mockRequest(() => {
    couponsStore = couponsStore.filter((c) => c._id !== id);
    return { deleted: true };
  });
}
