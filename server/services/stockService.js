
const Product = require("../models/Product");

// RESERVE STOCK FOR AN ORDER
const reserveStock = async (order, session) => {
  if (!session) {
    throw new Error("A MongoDB session is required to reserve stock");
  }

  // Prevent duplicate deduction using the in-memory document.
  if (order.stockDeducted) {
    return false;
  }

  if (order.stockRestored) {
    throw new Error(
      "Stock has already been restored for this order"
    );
  }

  // Atomically claim the stock reservation.
  // This prevents multiple operations from reserving the same order.
  const reservation = await order.constructor.findOneAndUpdate(
    {
      _id: order._id,
      stockDeducted: false,
      stockRestored: false
    },
    {
      $set: {
        stockDeducted: true
      }
    },
    {
      new: true,
      session
    }
  );

  if (!reservation) {
    // Check the latest order state to distinguish duplicate
    // reservation from an invalid restored order.
    const latestOrder = await order.constructor
      .findById(order._id)
      .session(session);

    if (!latestOrder) {
      throw new Error("Order not found while reserving stock");
    }

    if (latestOrder.stockRestored) {
      throw new Error(
        "Stock has already been restored for this order"
      );
    }

    if (latestOrder.stockDeducted) {
      order.stockDeducted = true;
      return false;
    }

    throw new Error(
      "Unable to reserve stock for this order"
    );
  }

  // Keep the in-memory document synchronized.
  order.stockDeducted = true;

  // Deduct stock from every product.
  for (const item of order.items) {
    if (!item.product || !Number.isInteger(item.quantity) || item.quantity <= 0) {
      throw new Error(
        `Invalid product or quantity in order: ${item.name}`
      );
    }

    const product = await Product.findOneAndUpdate(
      {
        _id: item.product,
        isActive: true,
        stockQuantity: {
          $gte: item.quantity
        }
      },
      {
        $inc: {
          stockQuantity: -item.quantity
        }
      },
      {
        new: true,
        session
      }
    );

    if (!product) {
      const error = new Error(
        `Product is unavailable or insufficient stock: ${item.name}`
      );

      error.statusCode = 409;
      throw error;
    }
  }

  return true;
};


// RESTORE STOCK WHEN AN ELIGIBLE ORDER IS CANCELLED
const restoreStock = async (order, session) => {
  if (!session) {
    throw new Error("A MongoDB session is required to restore stock");
  }

  // Nothing to restore if stock was never deducted.
  if (!order.stockDeducted || order.stockRestored) {
    return false;
  }

  // Atomically claim restoration.
  // Only one operation can change stockRestored from false to true.
  const restoration = await order.constructor.findOneAndUpdate(
    {
      _id: order._id,
      stockDeducted: true,
      stockRestored: false
    },
    {
      $set: {
        stockRestored: true
      }
    },
    {
      new: true,
      session
    }
  );

  if (!restoration) {
    return false;
  }

  // Keep the in-memory order document synchronized.
  order.stockRestored = true;

  // Restore each product's stock.
  for (const item of order.items) {
    if (!item.product || !Number.isInteger(item.quantity) || item.quantity <= 0) {
      throw new Error(
        `Invalid product or quantity while restoring stock: ${item.name}`
      );
    }

    const result = await Product.updateOne(
      {
        _id: item.product
      },
      {
        $inc: {
          stockQuantity: item.quantity
        }
      },
      {
        session
      }
    );

    if (result.matchedCount === 0) {
      throw new Error(
        `Product not found while restoring stock: ${item.name}`
      );
    }
  }

  return true;
};


module.exports = {
  reserveStock,
  restoreStock
};
