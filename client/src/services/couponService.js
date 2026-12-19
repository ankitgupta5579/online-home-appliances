
import api from "./api.js";

function getResponseData(response) {
  return response.data?.data ?? response.data;
}

function handleApiError(error, fallbackMessage) {
  const message =
    error.response?.data?.message || fallbackMessage;

  throw new Error(message, { cause: error });
}

// Get all coupons (Admin).
export async function getCoupons() {
  try {
    const { data } = await api.get("/coupons");

    if (Array.isArray(data)) return data;

    return data.coupons ?? data.data?.coupons ?? [];
  } catch (error) {
    handleApiError(error, "Unable to load coupons.");
  }
}

// Create coupon (Admin).
export async function createCoupon(couponData) {
  try {
    const response = await api.post("/coupons", couponData);
    const data = getResponseData(response);

    return data.coupon ?? data;
  } catch (error) {
    handleApiError(error, "Unable to create coupon.");
  }
}

// Update coupon (Admin).
export async function updateCoupon(couponId, couponData) {
  try {
    const response = await api.put(
      `/coupons/${couponId}`,
      couponData
    );

    const data = getResponseData(response);

    return data.coupon ?? data;
  } catch (error) {
    handleApiError(error, "Unable to update coupon.");
  }
}

// Delete coupon (Admin).
export async function deleteCoupon(couponId) {
  try {
    const response = await api.delete(`/coupons/${couponId}`);
    return getResponseData(response);
  } catch (error) {
    handleApiError(error, "Unable to delete coupon.");
  }
}

// Get active eligible coupons for checkout / cart suggestions (Customer or Guest).
export async function getAvailableCoupons() {
  try {
    const response = await api.get("/coupons/available");
    const data = getResponseData(response);

    if (Array.isArray(data)) return data;
    const available = data?.coupons ?? data?.data?.coupons ?? [];
    const used = data?.usedCoupons ?? data?.data?.usedCoupons ?? [];

    return [
      ...(Array.isArray(available) ? available : []),
      ...(Array.isArray(used)
        ? used.map((coupon) => ({ ...coupon, alreadyUsed: true }))
        : []),
    ];
  } catch {
    return [];
  }
}

// Validate coupon (Customer).
export async function validateCoupon(code) {
  try {
    const response = await api.post("/coupons/validate", {
      code: String(code || "").trim().toUpperCase(),
    });

    const data = getResponseData(response);

    return {
      ...data,
      valid: data.valid ?? data.success ?? Boolean(data.coupon),
      discountAmount: Number(
        data.discountAmount ?? data.discount ?? 0
      ),
    };
  } catch (error) {
    handleApiError(error, "Unable to validate coupon.");
  }
}
