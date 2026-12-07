const Product = require("../models/Product");

// Reserve stock for an order
const reserveStock = async (order, session) => {
  // Prevent duplicate stock deduction
  if (order.stockDeducted) {
    return false;
  }

  if (order.stockRestored) {
    throw new Error("Stock has already been restored for this order");
  }

  for (const item of order.items) {
    const product = await Product.findOneAndUpdate(
      {
        _id: item.product,
        isActive: true,
        stockQuantity: { $gte: item.quantity }
      },
      {
        $inc: { stockQuantity: -item.quantity }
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

  order.stockDeducted = true;
  await order.save({ session });

  return true;
};

// Restore stock when an eligible order is cancelled
const restoreStock = async (order, session) => {
  if (!order.stockDeducted || order.stockRestored) {
    return false;
  }

  // Claim the restoration operation only once
  const result = await order.constructor.updateOne(
    {
      _id: order._id,
      stockDeducted: true,
      stockRestored: false
    },
    {
      $set: { stockRestored: true }
    },
    { session }
  );

  if (result.modifiedCount === 0) {
    return false;
  }

  // Keep the in-memory order document synchronized.
  order.stockRestored = true;

  for (const item of order.items) {
    const product = await Product.updateOne(
      { _id: item.product },
      {
        $inc: { stockQuantity: item.quantity }
      },
      { session }
    );

    if (product.matchedCount === 0) {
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
