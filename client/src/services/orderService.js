import api, { USE_MOCK, mockRequest } from "./api";
import { mockOrders } from "../data/mockOrders";
import { mockProducts } from "../data/mockProducts";
import { validateCoupon } from "./couponService";

let ordersStore = [...mockOrders];

const normalizeStatus = (value, fallback = "pending") =>
  String(value || fallback).toLowerCase();

function normalizeOrderItem(item) {
  const product =
    item.product && typeof item.product === "object"
      ? item.product
      : {};

  const productId =
    product._id ||
    item.productId?._id ||
    item.productId ||
    item.product;

  const images = product.images || item.images || [];

  const image =
    item.image ||
    (Array.isArray(images)
      ? images[0]?.url || images[0] || ""
      : "");

  const price = Number(
    item.price ?? item.unitPrice ?? product.price ?? 0
  );

  const quantity = Number(item.quantity || 1);

  return {
    ...item,
    productId: productId ? String(productId) : "",
    name: item.name || product.name || "Product",
    image,
    price,
    quantity,
    lineTotal: Number(item.lineTotal ?? price * quantity),
  };
}

function normalizeOrder(order) {
  if (!order) return null;

  const address = order.shippingAddress || {};
  const user =
    order.user && typeof order.user === "object"
      ? order.user
      : {};

  const items = Array.isArray(order.items)
    ? order.items.map(normalizeOrderItem)
    : [];

  const subtotal = Number(order.subtotal ?? 0);
  const discount = Number(order.discount ?? 0);

  const deliveryCharge = Number(
    order.deliveryCharge ?? order.shippingFee ?? 0
  );

  const totalAmount = Number(
    order.totalAmount ??
      subtotal - discount + deliveryCharge
  );

  return {
    ...order,
    _id: order._id,
    orderNumber: order.orderNumber || order.orderId || "",

    customerId: user._id || order.customerId || order.user || "",
    customerName:
      order.customerName || user.name || user.fullName || "Customer",
    customerEmail:
      order.customerEmail || user.email || "",

    orderStatus: normalizeStatus(order.orderStatus),
    paymentMethod: normalizeStatus(order.paymentMethod, ""),
    paymentStatus: normalizeStatus(order.paymentStatus),

    items,
    subtotal,
    discount,
    deliveryCharge,
    totalAmount,

    shippingAddress: {
      ...address,
      fullName:
        address.fullName || address.name || "",
      line1:
        address.line1 || address.addressLine || "",
      line2:
        address.line2 || address.landmark || "",
      city: address.city || "",
      state: address.state || "",
      pincode:
        address.pincode || address.postalCode || "",
      phone: address.phone || "",
    },
  };
}

function extractOrder(data) {
  return normalizeOrder(
    data?.order ||
      data?.data?.order ||
      data?.data ||
      data
  );
}

function extractOrders(data) {
  const orders = Array.isArray(data)
    ? data
    : data?.orders ||
      data?.data?.orders ||
      (Array.isArray(data?.data) ? data.data : []);

  return Array.isArray(orders)
    ? orders.map(normalizeOrder).filter(Boolean)
    : [];
}

function filterOrders(orders, params = {}) {
  const {
    search,
    status,
    paymentStatus,
    dateFrom,
    dateTo,
  } = params;

  let filtered = [...orders];

  if (search?.trim()) {
    const query = search.trim().toLowerCase();

    filtered = filtered.filter((order) =>
      [
        order.orderNumber,
        order.customerName,
        order.customerEmail,
      ].some((value) =>
        String(value || "").toLowerCase().includes(query)
      )
    );
  }

  if (status && status !== "all") {
    filtered = filtered.filter(
      (order) => order.orderStatus === status.toLowerCase()
    );
  }

  if (paymentStatus && paymentStatus !== "all") {
    filtered = filtered.filter(
      (order) =>
        order.paymentStatus === paymentStatus.toLowerCase()
    );
  }

  if (dateFrom) {
    const from = new Date(`${dateFrom}T00:00:00`);
    filtered = filtered.filter(
      (order) => new Date(order.createdAt) >= from
    );
  }

  if (dateTo) {
    const to = new Date(`${dateTo}T23:59:59.999`);
    filtered = filtered.filter(
      (order) => new Date(order.createdAt) <= to
    );
  }

  return filtered;
}

/**
 * Authoritative order pricing preview from backend.
 */
export async function calculateOrderPreview({
  items,
  couponCode,
}) {
  if (!USE_MOCK) {
    const { data } = await api.post("/orders/preview", {
      items,
      couponCode,
    });

    return data;
  }

  let subtotal = 0;

  for (const item of items) {
    const product = mockProducts.find(
      (p) => p._id === (item.productId || item._id)
    );

    const unitPrice = product
      ? product.price
      : Number(item.price || 0);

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
    await new Promise((resolve) => setTimeout(resolve, 250));
  }

  const deliveryCharge =
    subtotal >= 5000 || subtotal === 0 ? 0 : 299;

  const totalAmount = Math.max(
    0,
    subtotal - discount + deliveryCharge
  );

  return {
    subtotal,
    discount,
    deliveryCharge,
    totalAmount,
    appliedCoupon,
    couponError,
  };
}

/**
 * Create an order.
 */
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
    const orderNumber =
      `NIV-2026-${1017 + ordersStore.length}`;

    const resolvedItems = payload.items.map((item) => {
      const product = mockProducts.find(
        (p) => p._id === (item.productId || item._id)
      );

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
      customerEmail:
        payload.customerEmail || "customer@nivaas.example",
      items: resolvedItems,
      subtotal: preview.subtotal,
      discount: preview.discount,
      deliveryCharge: preview.deliveryCharge,
      totalAmount: preview.totalAmount,
      couponCode: preview.appliedCoupon?.code || null,
      paymentMethod: payload.paymentMethod,
      paymentStatus:
        payload.paymentMethod === "razorpay" ? "paid" : "pending",
      orderStatus: "confirmed",
      shippingAddress: payload.shippingAddress,
      paymentReference: payload.paymentReference || null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    ordersStore = [newOrder, ...ordersStore];

    return normalizeOrder(newOrder);
  });
}

/**
 * Get logged-in customer's orders.
 */
export async function getMyOrders(customerId) {
  if (!USE_MOCK) {
    const { data } = await api.get("/orders/my-orders");
    return extractOrders(data);
  }

  return mockRequest(() =>
    ordersStore
      .filter((order) =>
        customerId
          ? order.customerId === customerId ||
            order.customerId === "cust-1"
          : true
      )
      .map(normalizeOrder)
  );
}

/**
 * Get a single order by MongoDB ID.
 */
export async function getOrderById(id) {
  if (!USE_MOCK) {
    const { data } = await api.get(`/orders/${id}`);
    return extractOrder(data);
  }

  return mockRequest(() => {
    const found = ordersStore.find(
      (order) =>
        order._id === id || order.orderNumber === id
    );

    if (!found) {
      const error = new Error("Order not found");
      error.status = 404;
      throw error;
    }

    return normalizeOrder(found);
  });
}

/**
 * Get all orders for admin.
 */
export async function getAllOrders(params = {}) {
  if (!USE_MOCK) {
    const { data } = await api.get("/orders/admin/all");
    return filterOrders(extractOrders(data), params);
  }

  return mockRequest(() =>
    filterOrders(
      ordersStore.map(normalizeOrder),
      params
    )
  );
}

/**
 * Update order status (admin).
 * Backend expects uppercase enum values.
 */
export async function updateOrderStatus(id, orderStatus) {
  const backendStatus = String(orderStatus).toUpperCase();

  if (!USE_MOCK) {
    const { data } = await api.patch(
      `/orders/admin/${id}/status`,
      { orderStatus: backendStatus }
    );

    return extractOrder(data);
  }

  return mockRequest(() => {
    const index = ordersStore.findIndex(
      (order) => order._id === id
    );

    if (index === -1) {
      throw new Error("Order not found");
    }

    ordersStore[index] = {
      ...ordersStore[index],
      orderStatus: backendStatus.toLowerCase(),
      updatedAt: new Date().toISOString(),
    };

    return normalizeOrder(ordersStore[index]);
  });
}
