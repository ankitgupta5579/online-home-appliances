const mongoose = require("mongoose");
const Order = require("../models/Order");
const { restoreStock } = require("./stockService");
const { releaseCouponForOrder } = require("./couponService");
const { clearStoreCache } = require("../utils/storeCache");

let cleanupRunning = false;

/**
 * Safely expire abandoned unpaid Razorpay orders and release their
 * reserved stock and coupon usage exactly once.
 */
const releaseExpiredPendingOrders = async ({
  now = new Date(),
  batchSize = 50,
} = {}) => {
  if (cleanupRunning) {
    return { skipped: true, processed: 0, releasedOrderIds: [] };
  }

  cleanupRunning = true;
  const releasedOrderIds = [];

  try {
    const expiredCandidates = await Order.find({
      paymentMethod: "RAZORPAY",
      paymentStatus: "PENDING",
      orderStatus: "PENDING",
      paymentExpiresAt: { $ne: null, $lte: now },
    })
      .select("_id")
      .sort({ paymentExpiresAt: 1 })
      .limit(batchSize)
      .lean();

    for (const candidate of expiredCandidates) {
      const session = await mongoose.startSession();
      try {
        let released = false;

        await session.withTransaction(async () => {
          // Atomically claim the pending unpaid expired order inside the transaction.
          // If it was already paid, confirmed, or cancelled concurrently, claimed is null.
          const claimed = await Order.findOneAndUpdate(
            {
              _id: candidate._id,
              paymentMethod: "RAZORPAY",
              paymentStatus: "PENDING",
              orderStatus: "PENDING",
              paymentExpiresAt: { $ne: null, $lte: now },
            },
            {
              $set: {
                orderStatus: "CANCELLED",
                paymentStatus: "FAILED",
                cancelReason: "Payment window expired before completion",
              },
            },
            { new: true, session }
          );

          if (!claimed) {
            return;
          }

          await restoreStock(claimed, session);
          await releaseCouponForOrder(claimed._id, session);
          released = true;
        });

        if (released) {
          releasedOrderIds.push(String(candidate._id));
        }
      } catch (err) {
        console.error(
          `Expired Order Cleanup Error (${candidate._id}):`,
          err.message
        );
      } finally {
        await session.endSession();
      }
    }

    if (releasedOrderIds.length > 0) {
      clearStoreCache();
    }

    return {
      skipped: false,
      processed: releasedOrderIds.length,
      releasedOrderIds,
    };
  } finally {
    cleanupRunning = false;
  }
};

const startOrderCleanupScheduler = () => {
  const parsedInterval = Number(process.env.PAYMENT_CLEANUP_INTERVAL_MS);
  const intervalMs = Math.max(
    60 * 1000,
    Number.isFinite(parsedInterval) ? parsedInterval : 5 * 60 * 1000
  );

  // Run an initial sweep shortly after boot, then on a fixed interval.
  const bootTimer = setTimeout(() => {
    releaseExpiredPendingOrders().catch((err) =>
      console.error("Initial expired order sweep failed:", err.message)
    );
  }, 15 * 1000);
  bootTimer.unref();

  const intervalTimer = setInterval(() => {
    releaseExpiredPendingOrders().catch((err) =>
      console.error("Scheduled expired order sweep failed:", err.message)
    );
  }, intervalMs);
  intervalTimer.unref();

  return intervalTimer;
};

let lastLazyCleanupAt = 0;

/**
 * Throttled cleanup trigger safe for serverless environments (no background timer required).
 */
const maybeRunOrderCleanup = (minIntervalMs = 5 * 60 * 1000) => {
  const now = Date.now();
  if (now - lastLazyCleanupAt < minIntervalMs) {
    return;
  }
  lastLazyCleanupAt = now;
  releaseExpiredPendingOrders().catch((err) =>
    console.error("Lazy expired order sweep failed:", err.message)
  );
};

module.exports = {
  releaseExpiredPendingOrders,
  startOrderCleanupScheduler,
  maybeRunOrderCleanup,
};
