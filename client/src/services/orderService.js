import api, { USE_MOCK, mockRequest } from "./api";
import { mockOrders } from "../data/mockOrders";
import { mockProducts } from "../data/mockProducts";
import { validateCoupon } from "./couponService";

let ordersStore = [...mockOrders];

/**
 * Authoritative order pricing preview from the backend (mocked when VITE_USE_MOCK=true).
 * Security rule: frontend never trusts its own final payable calculation for order submission.
 */
export async function calculateOrderPreview({ items, couponCode }) {
  if (!USE_MOCK) {
    const { data } = await api.post("/orders/preview", { items, couponCode });
    return data;
  }

  // Resolve unit prices from catalog in mock backend rather than trusting client price
  let subtotal = 0;
  for (const item of items) {
    const product = mockProducts.find((p) => p._id === (item.productId || item._id));
    const unitPrice = product ? product.price : Number(item.price || 0);
    subtotal += unitPrice * Number(item.quantity || 1);
  }

  let discount = 0;
  let appliedCoupon = null;
  let couponError = null;

  if (couponCode) {
    const res = await validateCoupon(couponCode, subtotal);
    if (res.valid) {
      discount = res.discountAmount;
      appliedCoupon = res.coupon;
    } else {
      couponError = res.message;
    }
  } else {
    await new Promise((r) => setTimeout(r, 250));
  }

  // Free white-glove delivery on appliance orders >= ₹5,000, else ₹299
  const deliveryCharge = subtotal >= 5000 || subtotal === 0 ? 0 : 299;
  const totalAmount = Math.max(0, subtotal - discount + deliveryCharge);

  return {
    subtotal,
    discount,
    deliveryCharge,
    totalAmount,
    appliedCoupon,
    couponError,
  };
}

export async function createOrder(payload) {
  if (!USE_MOCK) {
    const { data } = await api.post("/orders", payload);
    return data;
  }

  const preview = await calculateOrderPreview({
    items: payload.items,
    couponCode: payload.couponCode,
  });

  return mockRequest(() => {
    const orderNumber = `NIV-2026-${1017 + ordersStore.length}`;
    const resolvedItems = payload.items.map((item) => {
      const product = mockProducts.find((p) => p._id === (item.productId || item._id));
      return {
        productId: item.productId || item._id,
        name: product?.name || item.name,
        price: product?.price || item.price,
        quantity: item.quantity,
        image: product?.images?.[0] || item.image,
      };
    });

    const newOrder = {
      _id: `ord-${Date.now()}`,
      orderNumber,
      customerId: payload.customerId || "cust-1",
      customerName: payload.shippingAddress.fullName,
      customerEmail: payload.customerEmail || "customer@nivaas.example",
      items: resolvedItems,
      subtotal: preview.subtotal,
      discount: preview.discount,
      deliveryCharge: preview.deliveryCharge,
      totalAmount: preview.totalAmount,
      couponCode: preview.appliedCoupon?.code || null,
      paymentMethod: payload.paymentMethod,
      paymentStatus: payload.paymentMethod === "razorpay" ? "paid" : "pending",
      orderStatus: "confirmed",
      shippingAddress: payload.shippingAddress,
      paymentReference: payload.paymentReference || null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    ordersStore = [newOrder, ...ordersStore];
    return newOrder;
  });
}

export async function getMyOrders(customerId) {
  if (!USE_MOCK) {
    const { data } = await api.get("/orders/my-orders");
    return data;
  }

  return mockRequest(() =>
    ordersStore.filter((o) =>
      customerId ? o.customerId === customerId || o.customerId === "cust-1" : true
    )
  );
}

export async function getOrderById(id) {
  if (!USE_MOCK) {
    const { data } = await api.get(`/orders/${id}`);
    return data;
  }

  return mockRequest(() => {
    const found = ordersStore.find((o) => o._id === id || o.orderNumber === id);
    if (!found) {
      const err = new Error("Order not found");
      err.status = 404;
      throw err;
    }
    return found;
  });
}

export async function getAllOrders(params = {}) {
  if (!USE_MOCK) {
    const { data } = await api.get("/orders", { params });
    return data;
  }

  return mockRequest(() => {
    let list = [...ordersStore];
    const { search, status, paymentStatus, dateFrom, dateTo } = params;

    if (search) {
      const q = search.toLowerCase();
      list = list.filter(
        (o) =>
          o.orderNumber.toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          o.customerEmail.toLowerCase().includes(q)
      );
    }
    if (status && status !== "all") {
      list = list.filter((o) => o.orderStatus === status);
    }
    if (paymentStatus && paymentStatus !== "all") {
      list = list.filter((o) => o.paymentStatus === paymentStatus);
    }
    if (dateFrom) {
      list = list.filter((o) => new Date(o.createdAt) >= new Date(dateFrom));
    }
    if (dateTo) {
      list = list.filter((o) => new Date(o.createdAt) <= new Date(dateTo + "T23:59:59Z"));
    }

    return list;
  });
}

export async function updateOrderStatus(id, orderStatus) {
  if (!USE_MOCK) {
    const { data } = await api.put(`/orders/${id}/status`, { orderStatus });
    return data;
  }

  return mockRequest(() => {
    const idx = ordersStore.findIndex((o) => o._id === id);
    if (idx === -1) throw new Error("Order not found");
    ordersStore[idx] = {
      ...ordersStore[idx],
      orderStatus,
      updatedAt: new Date().toISOString(),
    };
    return ordersStore[idx];
  });
}
