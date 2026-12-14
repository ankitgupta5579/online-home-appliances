
const { notifyOrderCustomer } = require("../services/orderNotificationService");
const {
  generateOrderInvoicePdf,
  getInvoiceFilename,
} = require("../services/invoiceService");
const { clearStoreCache } = require("../utils/storeCache");
const mongoose = require("mongoose");
const crypto = require("crypto");

const Order = require("../models/Order");
const Cart = require("../models/Cart");
const Address = require("../models/Address");
const Product = require("../models/Product");
const User = require("../models/User");

const {
  reserveStock,
  restoreStock
} = require("../services/stockService");

const {
  validateCouponForUser,
  reserveCouponForOrder,
  releaseCouponForOrder
} = require("../services/couponService");

const generateOrderNumber = () => {
  return `ORD-${Date.now()}-${crypto
    .randomBytes(3)
    .toString("hex")
    .toUpperCase()}`;
};

// ORDER PRICE PREVIEW
const getOrderPreview = async (req, res) => {
  try {
    const { couponCode } = req.body || {};

    const cart = await Cart.findOne({
      user: req.user._id
    }).populate("items.product");

    if (!cart || cart.items.length === 0) {
      return res.status(400).json({
        message: "Your cart is empty"
      });
    }

    let subtotal = 0;

    for (const item of cart.items) {
      const product = item.product;

      if (!product || !product.isActive) {
        return res.status(400).json({
          message: "One or more products are no longer available"
        });
      }

      if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
        return res.status(400).json({
          message: "Invalid product quantity"
        });
      }

      if (product.stockQuantity < item.quantity) {
        return res.status(409).json({
          message: `${product.name} does not have enough stock`
        });
      }

      subtotal += product.price * item.quantity;
    }

    const roundedSubtotal = Math.round(subtotal * 100) / 100;
    const deliveryCharge = roundedSubtotal >= 1000 ? 0 : 50;

    let discount = 0;
    let appliedCoupon = null;
    let couponError = null;

    if (couponCode) {
      try {
        const result = await validateCouponForUser({
          code: couponCode,
          userId: req.user._id,
          subtotal: roundedSubtotal
        });

        discount = result.discount;

        appliedCoupon = {
          code: result.coupon.code,
          description: result.coupon.description,
          discountType: result.coupon.discountType,
          value: result.coupon.value
        };
      } catch (error) {
        couponError = error.message;
      }
    }

    const totalAmount = Math.max(
      0,
      Math.round((roundedSubtotal + deliveryCharge - discount) * 100) / 100
    );

    return res.status(200).json({
      message: "Order preview calculated successfully",
      subtotal: roundedSubtotal,
      discount,
      deliveryCharge,
      totalAmount,
      appliedCoupon,
      couponError
    });
  } catch (error) {
    console.error("Order Preview Error:", error);

    return res.status(500).json({
      message: "Failed to calculate order preview"
    });
  }
};

// CREATE ORDER
const createOrder = async (req, res) => {
  const session = await mongoose.startSession();

  try {
    const { addressId, paymentMethod, couponCode } = req.body || {};

    if (!addressId || !mongoose.Types.ObjectId.isValid(addressId)) {
      return res.status(400).json({
        message: "Please provide a valid address ID"
      });
    }

    if (!["COD", "RAZORPAY"].includes(paymentMethod)) {
      return res.status(400).json({
        message: "Payment method must be COD or RAZORPAY"
      });
    }

    let createdOrder;

    await session.withTransaction(async () => {
      const address = await Address.findOne({
        _id: addressId,
        user: req.user._id
      }).session(session);

      if (!address) {
        const error = new Error("Delivery address not found");
        error.statusCode = 404;
        throw error;
      }

      const cart = await Cart.findOne({
        user: req.user._id
      })
        .session(session)
        .populate({
          path: "items.product",
          options: { session }
        });

      if (!cart || cart.items.length === 0) {
        const error = new Error("Your cart is empty");
        error.statusCode = 400;
        throw error;
      }

      let subtotal = 0;
      const orderItems = [];

      for (const cartItem of cart.items) {
        const product = cartItem.product;

        if (!product || !product.isActive) {
          const error = new Error(
            "One or more products are no longer available"
          );
          error.statusCode = 400;
          throw error;
        }

        if (
          !Number.isInteger(cartItem.quantity) ||
          cartItem.quantity <= 0
        ) {
          const error = new Error("Invalid product quantity");
          error.statusCode = 400;
          throw error;
        }

        if (product.stockQuantity < cartItem.quantity) {
          const error = new Error(
            `${product.name} does not have enough stock`
          );
          error.statusCode = 409;
          throw error;
        }

        const lineTotal = product.price * cartItem.quantity;
        subtotal += lineTotal;

        orderItems.push({
          product: product._id,
          name: product.name,
          brand: product.brand,
          image: product.images?.[0]?.url || "",
          quantity: cartItem.quantity,
          price: product.price,
          lineTotal
        });
      }

      const roundedSubtotal = Math.round(subtotal * 100) / 100;
      const shippingFee = roundedSubtotal >= 1000 ? 0 : 50;

      let discount = 0;
      let appliedCoupon = null;

      if (couponCode) {
        const result = await validateCouponForUser({
          code: couponCode,
          userId: req.user._id,
          subtotal: roundedSubtotal,
          session
        });

        appliedCoupon = result.coupon;
        discount = result.discount;
      }

      const totalAmount = Math.max(
        0,
        Math.round((roundedSubtotal + shippingFee - discount) * 100) / 100
      );

      if (paymentMethod === "RAZORPAY" && totalAmount < 1) {
        const error = new Error(
          "Online payment requires an order total of at least ₹1. Please choose Cash on Delivery."
        );
        error.statusCode = 400;
        throw error;
      }

      const shippingAddress = {
        fullName: address.fullName,
        phone: address.phone,
        addressLine: address.addressLine,
        landmark: address.landmark,
        city: address.city,
        state: address.state,
        postalCode: address.postalCode,
        country: address.country
      };

      const parsedExpiry = Number(process.env.PAYMENT_EXPIRY_MINUTES);
      const expiryMinutes = Math.max(
        5,
        Number.isFinite(parsedExpiry) ? parsedExpiry : 30
      );

      const paymentExpiresAt =
        paymentMethod === "RAZORPAY"
          ? new Date(Date.now() + expiryMinutes * 60 * 1000)
          : null;

      const order = new Order({
        orderNumber: generateOrderNumber(),
        user: req.user._id,
        items: orderItems,
        shippingAddress,
        subtotal: roundedSubtotal,
        shippingFee,
        discount,
        couponCode: appliedCoupon?.code || null,
        couponDescription: appliedCoupon?.description || null,
        totalAmount,
        paymentMethod,
        paymentStatus: "PENDING",
        orderStatus:
          paymentMethod === "COD" ? "CONFIRMED" : "PENDING",
        razorpayOrderId: null,
        paymentExpiresAt,
        stockDeducted: false,
        stockRestored: false
      });

      await order.save({ session });

      if (appliedCoupon) {
        await reserveCouponForOrder({
          coupon: appliedCoupon,
          userId: req.user._id,
          order,
          discount,
          paymentMethod,
          session
        });
      }

      await reserveStock(order, session);

      if (paymentMethod === "COD") {
        cart.items = [];
        await cart.save({ session });
      }

      createdOrder = order;
    });

    clearStoreCache();

    // COD ORDER CONFIRMATION EMAIL (non-blocking after DB commit)
    if (createdOrder.paymentMethod === "COD") {
      void notifyOrderCustomer(createdOrder._id, "ORDER_CONFIRMED").catch((err) =>
        console.error("Background ORDER_CONFIRMED email error:", err.message)
      );
    }

    return res.status(201).json({
      message: "Order created and stock reserved successfully",
      order: createdOrder
    });

  } catch (error) {
    console.error("Create Order Error:", error);

    return res.status(error.statusCode || 500).json({
      message: error.statusCode
        ? error.message
        : "Failed to create order"
    });
  } finally {
    await session.endSession();
  }
};

// GET LOGGED-IN CUSTOMER'S ORDERS
const getMyOrders = async (req, res) => {
  try {
    const orders = await Order.find({
      user: req.user._id
    }).sort({ createdAt: -1 });

    return res.status(200).json({
      totalOrders: orders.length,
      orders
    });
  } catch (error) {
    console.error("Get My Orders Error:", error);

    return res.status(500).json({
      message: "Failed to fetch orders"
    });
  }
};

// GET SINGLE ORDER FOR CUSTOMER
const getOrderById = async (req, res) => {
  try {
    const { orderId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(orderId)) {
      return res.status(400).json({
        message: "Invalid order ID"
      });
    }

    const order = await Order.findOne({
      _id: orderId,
      user: req.user._id
    });

    if (!order) {
      return res.status(404).json({
        message: "Order not found"
      });
    }

    return res.status(200).json({ order });
  } catch (error) {
    console.error("Get Order Error:", error);

    return res.status(500).json({
      message: "Failed to fetch order"
    });
  }
};

// ADMIN: GET SINGLE ORDER WITH CUSTOMER DETAILS
const getAdminOrderById = async (req, res) => {
  try {
    const { orderId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(orderId)) {
      return res.status(400).json({
        message: "Invalid order ID"
      });
    }

    const order = await Order.findById(orderId)
      .populate("user", "name email");

    if (!order) {
      return res.status(404).json({
        message: "Order not found"
      });
    }

    return res.status(200).json({
      message: "Order details fetched successfully",
      order
    });
  } catch (error) {
    console.error("Admin Get Order Error:", error);

    return res.status(500).json({
      message: "Failed to fetch order details"
    });
  }
};

// CANCEL ORDER
const cancelOrder = async (req, res) => {
  const session = await mongoose.startSession();

  try {
    const { orderId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(orderId)) {
      return res.status(400).json({
        message: "Invalid order ID"
      });
    }

    let cancelledOrder;

    await session.withTransaction(async () => {
      const order = await Order.findOne({
        _id: orderId,
        user: req.user._id
      }).session(session);

      if (!order) {
        const error = new Error("Order not found");
        error.statusCode = 404;
        throw error;
      }

      if (!["PENDING", "CONFIRMED"].includes(order.orderStatus)) {
        const error = new Error(
          "This order can no longer be cancelled"
        );
        error.statusCode = 400;
        throw error;
      }

      if (order.paymentStatus === "PAID") {
        const error = new Error(
          "Paid orders require a refund process before cancellation"
        );
        error.statusCode = 400;
        throw error;
      }

      await restoreStock(order, session);
      await releaseCouponForOrder(order._id, session);

      order.orderStatus = "CANCELLED";
      if (order.paymentMethod === "RAZORPAY" && order.paymentStatus === "PENDING") {
        order.paymentStatus = "FAILED";
      }
      await order.save({ session });

      cancelledOrder = order;
    });

    clearStoreCache();
    void notifyOrderCustomer(cancelledOrder._id, "CANCELLED").catch((err) =>
      console.error("Background CANCELLED email error:", err.message)
    );

    return res.status(200).json({
      message: "Order cancelled, stock restored and coupon released",
      order: cancelledOrder
    });
  } catch (error) {
    console.error("Cancel Order Error:", error);

    return res.status(error.statusCode || 500).json({
      message: error.statusCode
        ? error.message
        : "Failed to cancel order"
    });
  } finally {
    await session.endSession();
  }
};

const ORDER_STATUS_FILTERS = [
  "PENDING",
  "CONFIRMED",
  "PROCESSING",
  "SHIPPED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "CANCELLED"
];

const PAYMENT_STATUS_FILTERS = ["PENDING", "PAID", "FAILED", "REFUNDED"];

const escapeRegex = (value) =>
  String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const parseDateBound = (rawDate, endOfDay = false) => {
  if (typeof rawDate !== "string" || !rawDate.trim()) return null;
  const trimmed = rawDate.trim();
  const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(trimmed);
  const parsed = isDateOnly
    ? new Date(`${trimmed}${endOfDay ? "T23:59:59.999" : "T00:00:00.000"}`)
    : new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

// Pure helper for unit-testable admin order filtering & pagination bounds
const buildAdminOrderFilter = (query = {}, matchedUserIds = []) => {
  const filter = {};
  const status = typeof query.status === "string" ? query.status.trim() : "";
  const paymentStatus =
    typeof query.paymentStatus === "string" ? query.paymentStatus.trim() : "";
  const search = typeof query.search === "string" ? query.search.trim() : "";

  if (status && status.toLowerCase() !== "all") {
    const normalizedStatus = status.toUpperCase();
    if (!ORDER_STATUS_FILTERS.includes(normalizedStatus)) {
      const error = new Error("Invalid order status filter");
      error.statusCode = 400;
      throw error;
    }
    filter.orderStatus = normalizedStatus;
  }

  if (paymentStatus && paymentStatus.toLowerCase() !== "all") {
    const normalizedPaymentStatus = paymentStatus.toUpperCase();
    if (!PAYMENT_STATUS_FILTERS.includes(normalizedPaymentStatus)) {
      const error = new Error("Invalid payment status filter");
      error.statusCode = 400;
      throw error;
    }
    filter.paymentStatus = normalizedPaymentStatus;
  }

  const fromDate = parseDateBound(query.dateFrom, false);
  if (query.dateFrom && !fromDate) {
    const error = new Error("Invalid dateFrom filter");
    error.statusCode = 400;
    throw error;
  }

  const toDate = parseDateBound(query.dateTo, true);
  if (query.dateTo && !toDate) {
    const error = new Error("Invalid dateTo filter");
    error.statusCode = 400;
    throw error;
  }

  if (fromDate || toDate) {
    filter.createdAt = {};
    if (fromDate) filter.createdAt.$gte = fromDate;
    if (toDate) filter.createdAt.$lte = toDate;
  }

  if (search) {
    const regex = new RegExp(escapeRegex(search), "i");
    const orClauses = [
      { orderNumber: regex },
      { "shippingAddress.fullName": regex },
      { "shippingAddress.phone": regex }
    ];
    if (Array.isArray(matchedUserIds) && matchedUserIds.length > 0) {
      orClauses.push({ user: { $in: matchedUserIds } });
    }
    filter.$or = orClauses;
  }

  const parsedPage = Number.parseInt(query.page, 10);
  const parsedLimit = Number.parseInt(query.limit, 10);
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  const limit =
    Number.isFinite(parsedLimit) && parsedLimit > 0
      ? Math.min(100, parsedLimit)
      : 20;

  return { filter, page, limit };
};

// ADMIN: GET PAGINATED & FILTERED ORDERS
const getAllOrders = async (req, res) => {
  try {
    const search =
      typeof req.query.search === "string" ? req.query.search.trim() : "";

    let matchedUserIds = [];
    if (search) {
      const searchRegex = new RegExp(escapeRegex(search), "i");
      const matchedUsers = await User.find({
        $or: [{ name: searchRegex }, { email: searchRegex }]
      })
        .select("_id")
        .lean();
      matchedUserIds = matchedUsers.map((u) => u._id);
    }

    const { filter, page, limit } = buildAdminOrderFilter(
      req.query,
      matchedUserIds
    );

    const totalOrders = await Order.countDocuments(filter);
    const totalPages = Math.max(1, Math.ceil(totalOrders / limit));
    const currentPage = Math.min(page, totalPages);
    const skip = (currentPage - 1) * limit;

    const orders = await Order.find(filter)
      .populate("user", "name email")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    return res.status(200).json({
      totalOrders,
      currentPage,
      totalPages,
      limit,
      orders
    });
  } catch (error) {
    console.error("Get All Orders Error:", error);

    return res.status(error.statusCode || 500).json({
      message: error.statusCode
        ? error.message
        : "Failed to fetch all orders"
    });
  }
};

// ADMIN: UPDATE ORDER STATUS
const updateOrderStatus = async (req, res) => {
  const session = await mongoose.startSession();

  try {
    const { orderId } = req.params;
    const orderStatus = String(
      req.body?.orderStatus || ""
    ).toUpperCase();

    const allowedStatuses = [
      "CONFIRMED",
      "PROCESSING",
      "SHIPPED",
      "OUT_FOR_DELIVERY",
      "DELIVERED",
      "CANCELLED"
    ];

    if (!mongoose.Types.ObjectId.isValid(orderId)) {
      return res.status(400).json({
        message: "Invalid order ID"
      });
    }

    if (!allowedStatuses.includes(orderStatus)) {
      return res.status(400).json({
        message: "Invalid order status"
      });
    }

    let updatedOrder;

    await session.withTransaction(async () => {
      const order = await Order.findById(orderId).session(session);

      if (!order) {
        const error = new Error("Order not found");
        error.statusCode = 404;
        throw error;
      }

      const currentStatus = order.orderStatus;

      // Prevent updates to cancelled orders
      if (currentStatus === "CANCELLED") {
        const error = new Error(
          "A cancelled order cannot be updated"
        );
        error.statusCode = 400;
        throw error;
      }

      // Prevent updates to delivered orders
      if (currentStatus === "DELIVERED") {
        const error = new Error(
          "A delivered order cannot be updated"
        );
        error.statusCode = 400;
        throw error;
      }

      // Prevent changing to the same status
      if (currentStatus === orderStatus) {
        const error = new Error(
          "Order already has this status"
        );
        error.statusCode = 400;
        throw error;
      }

      // CANCEL ORDER
      if (orderStatus === "CANCELLED") {
        if (order.paymentStatus === "PAID") {
          const error = new Error(
            "Paid orders require a refund process before cancellation"
          );
          error.statusCode = 400;
          throw error;
        }

        if (!["PENDING", "CONFIRMED"].includes(currentStatus)) {
          const error = new Error(
            "This order can no longer be cancelled"
          );
          error.statusCode = 400;
          throw error;
        }

        await restoreStock(order, session);
        await releaseCouponForOrder(order._id, session);

        order.orderStatus = "CANCELLED";
        if (order.paymentMethod === "RAZORPAY" && order.paymentStatus === "PENDING") {
          order.paymentStatus = "FAILED";
        }

        await order.save({ session });

        updatedOrder = order;
        return;
      }

      // RAZORPAY PAYMENT VALIDATION
      // COD orders are allowed to proceed with pending payment.
      if (
        order.paymentMethod === "RAZORPAY" &&
        order.paymentStatus !== "PAID"
      ) {
        const error = new Error(
          "Razorpay payment must be completed before order fulfilment"
        );
        error.statusCode = 400;
        throw error;
      }

      // VALID ORDER STATUS TRANSITIONS
      const validTransitions = {
        PENDING: ["CONFIRMED"],
        CONFIRMED: ["PROCESSING"],
        PROCESSING: ["SHIPPED"],
        SHIPPED: ["OUT_FOR_DELIVERY"],
        OUT_FOR_DELIVERY: ["DELIVERED"]
      };

      const nextStatuses = validTransitions[currentStatus] || [];

      if (!nextStatuses.includes(orderStatus)) {
        const error = new Error(
          `Invalid order status transition: ${currentStatus} to ${orderStatus}`
        );
        error.statusCode = 400;
        throw error;
      }

      order.orderStatus = orderStatus;

      await order.save({ session });

      updatedOrder = order;
    });

    const STATUS_TO_EMAIL_EVENT = {
      CONFIRMED: "ORDER_CONFIRMED",
      SHIPPED: "SHIPPED",
      OUT_FOR_DELIVERY: "OUT_FOR_DELIVERY",
      DELIVERED: "DELIVERED",
      CANCELLED: "CANCELLED"
    };

    clearStoreCache();
    const emailEvent = STATUS_TO_EMAIL_EVENT[orderStatus];
    if (emailEvent) {
      void notifyOrderCustomer(updatedOrder._id, emailEvent).catch((err) =>
        console.error("Background status email error:", err.message)
      );
    }

    return res.status(200).json({
      message:
        orderStatus === "CANCELLED"
          ? "Order cancelled, stock restored and coupon released"
          : "Order status updated successfully",
      order: updatedOrder
    });

  } catch (error) {
    console.error("Update Order Status Error:", error);

    return res.status(error.statusCode || 500).json({
      message: error.statusCode
        ? error.message
        : "Failed to update order status"
    });

  } finally {
    await session.endSession();
  }
};

// ADMIN: MARK A COD ORDER AS PAID
const markCodOrderAsPaid = async (req, res) => {
  const session = await mongoose.startSession();

  try {
    const { orderId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(orderId)) {
      return res.status(400).json({
        message: "Invalid order ID"
      });
    }

    let updatedOrder;

    await session.withTransaction(async () => {
      const order = await Order.findById(orderId).session(session);

      if (!order) {
        const error = new Error("Order not found");
        error.statusCode = 404;
        throw error;
      }

      if (order.paymentMethod !== "COD") {
        const error = new Error(
          "Only Cash on Delivery orders can be manually marked as paid"
        );
        error.statusCode = 400;
        throw error;
      }

      if (order.orderStatus === "CANCELLED") {
        const error = new Error(
          "A cancelled order cannot be marked as paid"
        );
        error.statusCode = 400;
        throw error;
      }

      if (order.paymentStatus === "PAID") {
        const error = new Error("This order is already marked as paid");
        error.statusCode = 400;
        throw error;
      }

      order.paymentStatus = "PAID";
      await order.save({ session });

      updatedOrder = order;
    });

    clearStoreCache();
    void notifyOrderCustomer(updatedOrder._id, "PAYMENT_RECEIVED").catch((err) =>
      console.error("Background payment email error:", err.message)
    );

    return res.status(200).json({
      message: "COD payment marked as paid successfully",
      order: updatedOrder
    });
  } catch (error) {
    console.error("Mark COD Order As Paid Error:", error);

    return res.status(error.statusCode || 500).json({
      message: error.statusCode
        ? error.message
        : "Failed to mark COD payment as paid"
    });
  } finally {
    await session.endSession();
  }
};

// ADMIN: GET STORE ANALYTICS FROM REAL DATABASE RECORDS
const getAdminAnalytics = async (req, res) => {
  try {
    const range = ["30d", "90d", "180d"].includes(req.query.range)
      ? req.query.range
      : "180d";

    const now = new Date();
    let startDate;
    let buckets = [];

    if (range === "30d") {
      startDate = new Date(now);
      startDate.setDate(startDate.getDate() - 27);
      startDate.setHours(0, 0, 0, 0);

      buckets = Array.from({ length: 4 }, (_, index) => {
        const bucketStart = new Date(startDate);
        bucketStart.setDate(startDate.getDate() + index * 7);
        const bucketEnd = new Date(bucketStart);
        bucketEnd.setDate(bucketStart.getDate() + 7);
        return {
          label: `Wk ${index + 1}`,
          start: bucketStart,
          end: bucketEnd,
          revenue: 0,
          orders: 0
        };
      });
    } else {
      const monthCount = range === "90d" ? 3 : 6;
      startDate = new Date(
        now.getFullYear(),
        now.getMonth() - (monthCount - 1),
        1
      );

      buckets = Array.from({ length: monthCount }, (_, index) => {
        const date = new Date(
          now.getFullYear(),
          now.getMonth() - (monthCount - 1 - index),
          1
        );
        const nextMonth = new Date(
          date.getFullYear(),
          date.getMonth() + 1,
          1
        );

        return {
          label: date.toLocaleString("en-IN", { month: "short" }),
          start: date,
          end: nextMonth,
          revenue: 0,
          orders: 0
        };
      });
    }

    const ordersInRange = await Order.find({
      createdAt: { $gte: startDate }
    })
      .select("totalAmount paymentMethod paymentStatus orderStatus items createdAt")
      .lean();

    const productUnitsMap = new Map();

    const summary = {
      paidRevenue: 0,
      pendingCodAmount: 0,
      totalOrders: 0,
      activeOrders: 0,
      cancelledOrders: 0,
      paidOrders: 0,
      pendingOrders: 0
    };

    const paymentBreakdown = {
      cod: { orders: 0, paidRevenue: 0, pendingRevenue: 0 },
      razorpay: { orders: 0, paidRevenue: 0, pendingRevenue: 0 }
    };

    const statusBreakdown = {
      PENDING: 0,
      CONFIRMED: 0,
      PROCESSING: 0,
      SHIPPED: 0,
      OUT_FOR_DELIVERY: 0,
      DELIVERED: 0,
      CANCELLED: 0
    };

    for (const order of ordersInRange) {
      summary.totalOrders += 1;

      const statusKey = String(
        order.orderStatus || "PENDING"
      ).toUpperCase();

      if (Object.prototype.hasOwnProperty.call(statusBreakdown, statusKey)) {
        statusBreakdown[statusKey] += 1;
      }

      if (statusKey === "CANCELLED") {
        summary.cancelledOrders += 1;
        continue;
      }

      summary.activeOrders += 1;

      const amount = Number(order.totalAmount || 0);
      const isPaid = order.paymentStatus === "PAID";
      const isPending = order.paymentStatus === "PENDING";
      const isCod = order.paymentMethod === "COD";
      const isRazorpay = order.paymentMethod === "RAZORPAY";

      if (isPaid) {
        summary.paidRevenue += amount;
        summary.paidOrders += 1;
      } else if (isPending) {
        summary.pendingOrders += 1;

        if (isCod) {
          summary.pendingCodAmount += amount;
        }
      }

      if (isCod) {
        paymentBreakdown.cod.orders += 1;

        if (isPaid) {
          paymentBreakdown.cod.paidRevenue += amount;
        } else if (isPending) {
          paymentBreakdown.cod.pendingRevenue += amount;
        }
      } else if (isRazorpay) {
        paymentBreakdown.razorpay.orders += 1;

        if (isPaid) {
          paymentBreakdown.razorpay.paidRevenue += amount;
        } else if (isPending) {
          paymentBreakdown.razorpay.pendingRevenue += amount;
        }
      }

      const createdAt = new Date(order.createdAt);

      const bucket = buckets.find(
        (b) => createdAt >= b.start && createdAt < b.end
      );

      if (bucket) {
        bucket.orders += 1;

        if (isPaid) {
          bucket.revenue += amount;
        }
      }

      if (isPaid || (isCod && isPending)) {
        for (const item of order.items || []) {
          const prodId = String(item.product || "");

          if (!prodId) continue;

          const prev = productUnitsMap.get(prodId) || {
            productId: prodId,
            name: item.name || "Product",
            units: 0,
            paidRevenue: 0
          };

          prev.units += Number(item.quantity || 0);

          if (isPaid) {
            prev.paidRevenue += Number(
              item.lineTotal ?? item.price * item.quantity ?? 0
            );
          }

          productUnitsMap.set(prodId, prev);
        }
      }
    }

    const bestSelling = [...productUnitsMap.values()]
      .sort((a, b) => b.units - a.units)
      .slice(0, 5)
      .map(({ name, units }) => ({ name, units }));

    const productIds = [...productUnitsMap.keys()].filter((id) =>
      mongoose.Types.ObjectId.isValid(id)
    );

    const productDocs = productIds.length
      ? await Product.find({ _id: { $in: productIds } })
          .populate("category", "name")
          .select("category")
          .lean()
      : [];

    const categoryByProductId = new Map();

    for (const prod of productDocs) {
      categoryByProductId.set(
        String(prod._id),
        prod.category?.name || "Uncategorized"
      );
    }

    const categorySalesMap = new Map();

    for (const entry of productUnitsMap.values()) {
      if (entry.paidRevenue <= 0) continue;

      const catName =
        categoryByProductId.get(entry.productId) || "Other Appliances";

      categorySalesMap.set(
        catName,
        (categorySalesMap.get(catName) || 0) + entry.paidRevenue
      );
    }

    const categorySales = [...categorySalesMap.entries()]
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);

    // Store-wide dashboard overview & top/recent summaries executed in MongoDB
    const [
      overviewAgg,
      totalCustomers,
      totalProducts,
      mostReviewedDocs,
      recentOrders,
      recentCustomerDocs
    ] = await Promise.all([
      Order.aggregate([
        {
          $group: {
            _id: null,
            totalOrders: { $sum: 1 },
            pendingOrders: {
              $sum: {
                $cond: [{ $eq: ["$orderStatus", "PENDING"] }, 1, 0]
              }
            },
            paidRevenue: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $eq: ["$paymentStatus", "PAID"] },
                      { $ne: ["$orderStatus", "CANCELLED"] }
                    ]
                  },
                  "$totalAmount",
                  0
                ]
              }
            }
          }
        }
      ]),
      User.countDocuments({ role: "customer" }),
      Product.countDocuments(),
      Product.find()
        .sort({ numReviews: -1, rating: -1, createdAt: -1 })
        .limit(5)
        .select("name brand price numReviews rating")
        .lean(),
      Order.find()
        .sort({ createdAt: -1 })
        .limit(5)
        .populate("user", "name email")
        .select(
          "orderNumber user shippingAddress orderStatus paymentStatus paymentMethod totalAmount createdAt"
        )
        .lean(),
      User.find({ role: "customer" })
        .sort({ createdAt: -1 })
        .limit(5)
        .select("name email createdAt")
        .lean()
    ]);

    const recentCustomerIds = recentCustomerDocs.map((c) => c._id);
    const customerOrderStats = recentCustomerIds.length
      ? await Order.aggregate([
          { $match: { user: { $in: recentCustomerIds } } },
          { $sort: { createdAt: -1 } },
          {
            $group: {
              _id: "$user",
              ordersCount: { $sum: 1 },
              city: { $first: "$shippingAddress.city" }
            }
          }
        ])
      : [];

    const statsByCustomerId = new Map(
      customerOrderStats.map((entry) => [String(entry._id), entry])
    );

    const recentCustomers = recentCustomerDocs.map((customer) => {
      const stats = statsByCustomerId.get(String(customer._id));
      return {
        _id: customer._id,
        name: customer.name,
        email: customer.email,
        joinedAt: customer.createdAt,
        ordersCount: stats?.ordersCount ?? 0,
        city: stats?.city || ""
      };
    });

    const mostReviewedProducts = mostReviewedDocs.map((product) => ({
      _id: product._id,
      name: product.name,
      brand: product.brand,
      price: product.price,
      rating: product.rating ?? 0,
      reviewCount: product.numReviews ?? 0
    }));

    const overviewStats = overviewAgg[0] || {};
    const overview = {
      paidRevenue: Number(overviewStats.paidRevenue || 0),
      totalOrders: Number(overviewStats.totalOrders || 0),
      pendingOrders: Number(overviewStats.pendingOrders || 0),
      totalCustomers,
      totalProducts
    };

    return res.status(200).json({
      range,
      summary,
      overview,
      paymentBreakdown,
      statusBreakdown,
      series: buckets.map(({ label, revenue, orders }) => ({
        label,
        revenue,
        orders
      })),
      bestSelling,
      categorySales,
      mostReviewedProducts,
      recentOrders,
      recentCustomers
    });
  } catch (error) {
    console.error("Admin Analytics Error:", error);

    return res.status(500).json({
      message: "Failed to load analytics"
    });
  }
};

// DOWNLOAD PDF INVOICE FOR CUSTOMER (OWN ORDER) OR ADMIN
const downloadOrderInvoice = async (req, res) => {
  try {
    const { orderId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(orderId)) {
      return res.status(400).json({
        message: "Invalid order ID"
      });
    }

    const order = await Order.findById(orderId).populate("user", "name email");

    if (!order) {
      return res.status(404).json({
        message: "Order not found"
      });
    }

    const ownerId = String(order.user?._id || order.user || "");
    const isOwner = Boolean(ownerId && ownerId === String(req.user._id));
    const isAdmin = req.user?.role === "admin";

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        message: "Access denied. You cannot download this invoice."
      });
    }

    const pdfBuffer = await generateOrderInvoicePdf(order);
    const filename = getInvoiceFilename(order);

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${filename}"`
    );
    res.setHeader("Content-Length", pdfBuffer.length);

    return res.status(200).send(pdfBuffer);
  } catch (error) {
    console.error("Download Order Invoice Error:", error);

    return res.status(500).json({
      message: "Failed to generate invoice"
    });
  }
};

module.exports = {
  createOrder,
  getOrderPreview,
  getMyOrders,
  getOrderById,
  getAdminOrderById,
  downloadOrderInvoice,
  cancelOrder,
  getAllOrders,
  getAdminAnalytics,
  updateOrderStatus,
  markCodOrderAsPaid,
  buildAdminOrderFilter
};
