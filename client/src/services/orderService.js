
import api, { USE_MOCK, mockRequest } from "./api.js";
import { mockOrders } from "../data/mockOrders.js";
import { mockProducts } from "../data/mockProducts.js";
import { validateCoupon } from "./couponService.js";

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
 * Calculate authoritative order preview.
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
    subtotal >= 1000 || subtotal === 0 ? 0 : 50;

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
  if (!USE_MOCK || import.meta.env?.PROD) {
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
 * Get a single order by MongoDB ID (Customer).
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
 * Get a single order by MongoDB ID (Admin).
 */
export async function getAdminOrderById(orderId) {
  if (!USE_MOCK) {
    const { data } = await api.get(
      `/orders/admin/${orderId}`
    );

    return extractOrder(data);
  }

  return getOrderById(orderId);
}

/**
 * Get paginated and filtered orders for admin.
 */
export async function getAllOrders(params = {}) {
  const page = Math.max(1, Number(params.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(params.limit) || 20));

  if (!USE_MOCK) {
    const queryParams = { page, limit };

    if (params.search?.trim()) queryParams.search = params.search.trim();
    if (params.status && params.status !== "all") {
      queryParams.status = String(params.status).toUpperCase();
    }
    if (params.paymentStatus && params.paymentStatus !== "all") {
      queryParams.paymentStatus = String(params.paymentStatus).toUpperCase();
    }
    if (params.dateFrom) queryParams.dateFrom = params.dateFrom;
    if (params.dateTo) queryParams.dateTo = params.dateTo;

    const { data } = await api.get("/orders/admin/all", {
      params: queryParams,
    });

    const orders = extractOrders(data);
    const totalOrders = Number(data?.totalOrders ?? orders.length);
    const totalPages = Math.max(
      1,
      Number(data?.totalPages ?? Math.ceil(totalOrders / limit))
    );
    const currentPage = Math.min(
      Math.max(1, Number(data?.currentPage ?? page)),
      totalPages
    );

    return {
      orders,
      totalOrders,
      currentPage,
      totalPages,
      limit: Number(data?.limit ?? limit),
    };
  }

  return mockRequest(() => {
    const filtered = filterOrders(ordersStore.map(normalizeOrder), params);
    const totalOrders = filtered.length;
    const totalPages = Math.max(1, Math.ceil(totalOrders / limit));
    const currentPage = Math.min(page, totalPages);
    const start = (currentPage - 1) * limit;

    return {
      orders: filtered.slice(start, start + limit),
      totalOrders,
      currentPage,
      totalPages,
      limit,
    };
  });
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

/**
 * Mark COD order payment as paid (admin).
 */
export async function markCodOrderAsPaid(orderId) {
  if (!USE_MOCK) {
    const { data } = await api.patch(
      `/orders/admin/${orderId}/mark-paid`
    );

    return extractOrder(data);
  }

  return mockRequest(() => {
    const index = ordersStore.findIndex(
      (order) => order._id === orderId
    );

    if (index === -1) {
      throw new Error("Order not found");
    }

    const order = ordersStore[index];

    if (normalizeStatus(order.paymentMethod, "") !== "cod") {
      throw new Error("Only COD orders can be marked as paid");
    }

    if (normalizeStatus(order.paymentStatus) === "paid") {
      throw new Error("This order is already paid");
    }

    ordersStore[index] = {
      ...order,
      paymentStatus: "paid",
      updatedAt: new Date().toISOString(),
    };

    return normalizeOrder(ordersStore[index]);
  });
}

/**
 * Get store analytics and dashboard summary for admin.
 */
export async function getAdminAnalytics(range = "180d") {
  if (!USE_MOCK) {
    const { data } = await api.get("/orders/admin/analytics", {
      params: { range },
    });
    return {
      ...data,
      recentOrders: Array.isArray(data?.recentOrders)
        ? data.recentOrders.map(normalizeOrder)
        : [],
    };
  }

  return mockRequest(() => {
    const normalized = ordersStore.map(normalizeOrder);
    const paidRevenue = normalized
      .filter(
        (order) =>
          order.paymentStatus === "paid" &&
          order.orderStatus !== "cancelled"
      )
      .reduce((sum, order) => sum + Number(order.totalAmount || 0), 0);

    return {
      range,
      overview: {
        paidRevenue,
        totalOrders: normalized.length,
        pendingOrders: normalized.filter(
          (order) => order.orderStatus === "pending"
        ).length,
        totalCustomers: 0,
        totalProducts: mockProducts.length,
      },
      series: [],
      bestSelling: [],
      categorySales: [],
      mostReviewedProducts: [...mockProducts]
        .sort((a, b) => (b.reviewCount || 0) - (a.reviewCount || 0))
        .slice(0, 5),
      recentOrders: normalized.slice(0, 5),
      recentCustomers: [],
    };
  });
}

/**
 * Cancel an order (customer).
 */
export async function cancelOrder(orderId) {
  if (!USE_MOCK) {
    const { data } = await api.patch(
      `/orders/${orderId}/cancel`
    );

    return extractOrder(data);
  }

  return mockRequest(() => {
    const index = ordersStore.findIndex(
      (order) => order._id === orderId
    );

    if (index === -1) {
      throw new Error("Order not found");
    }

    const order = ordersStore[index];
    const status = normalizeStatus(order.orderStatus);

    if (!["pending", "confirmed"].includes(status)) {
      throw new Error("This order cannot be cancelled");
    }

    if (normalizeStatus(order.paymentStatus) === "paid") {
      throw new Error(
        "Paid orders cannot be cancelled using this action"
      );
    }

    ordersStore[index] = {
      ...order,
      orderStatus: "cancelled",
      updatedAt: new Date().toISOString(),
    };

    return normalizeOrder(ordersStore[index]);
  });
}

/**
 * Download the PDF tax invoice for an order as a file in the browser.
 */
export async function downloadOrderInvoice(orderId, orderNumber) {
  if (USE_MOCK) {
    throw new Error("Invoice download is only available with live backend.");
  }

  let response;
  try {
    response = await api.get(`/orders/${orderId}/invoice`, {
      responseType: "blob",
    });
  } catch (error) {
    if (error?.response?.data instanceof Blob) {
      try {
        const text = await error.response.data.text();
        const parsed = JSON.parse(text);
        if (parsed?.message) {
          throw new Error(parsed.message, { cause: error });
        }
      } catch (parseErr) {
        if (parseErr instanceof Error && parseErr.cause === error) {
          throw parseErr;
        }
      }
    }
    throw error;
  }

  const safeNum = String(orderNumber || orderId || "order").replace(
    /[^a-zA-Z0-9_-]/g,
    ""
  );
  const filename = `NIVAAS-Invoice-${safeNum}.pdf`;

  const blob = new Blob([response.data], { type: "application/pdf" });
  const blobUrl = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = blobUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(blobUrl);
}
