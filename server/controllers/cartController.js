const mongoose = require("mongoose");
const Cart = require("../models/Cart");
const Product = require("../models/Product");

const CART_POPULATE = {
  path: "items.product",
  select: "name price originalPrice images brand category stockQuantity isActive",
  populate: {
    path: "category",
    select: "name",
  },
};

// Helper function to calculate cart totals (excluding deactivated/deleted items)
const formatCart = (cart) => {
  const items = (cart.items || [])
    .filter((item) => item && item.product && item.product.isActive !== false)
    .map((item) => {
      const product = item.product;

      return {
        product,
        quantity: item.quantity,
        itemTotal: product.price * item.quantity,
      };
    });

  const subtotal = items.reduce(
    (total, item) => total + item.itemTotal,
    0
  );

  return {
    _id: cart._id,
    items,
    totalItems: items.reduce(
      (total, item) => total + item.quantity,
      0
    ),
    subtotal,
  };
};

// GET: View customer's cart
const getCart = async (req, res) => {
  try {
    const cart = await Cart.findOne({
      user: req.user._id,
    }).populate(CART_POPULATE);

    if (!cart) {
      return res.status(200).json({
        message: "Cart is empty",
        cart: {
          items: [],
          totalItems: 0,
          subtotal: 0,
        },
      });
    }

    const activeItems = (cart.items || []).filter(
      (item) => item && item.product && item.product.isActive !== false
    );
    if (activeItems.length !== (cart.items || []).length) {
      cart.items = activeItems;
      await cart.save();
    }

    return res.status(200).json({
      message: "Cart fetched successfully",
      cart: formatCart(cart),
    });
  } catch (error) {
    console.error("Get cart error:", error);

    return res.status(500).json({
      message: "Failed to fetch cart",
    });
  }
};

// POST: Add product to cart
const addToCart = async (req, res) => {
  try {
    const { productId, quantity = 1 } = req.body || {};

    if (!mongoose.isValidObjectId(productId)) {
      return res.status(400).json({
        message: "Invalid product ID",
      });
    }

    const parsedQuantity =
      typeof quantity === "boolean" ? NaN : Number(quantity);

    if (
      !Number.isInteger(parsedQuantity) ||
      parsedQuantity < 1
    ) {
      return res.status(400).json({
        message: "Quantity must be a positive integer",
      });
    }

    const product = await Product.findOne({
      _id: productId,
      isActive: true,
    });

    if (!product) {
      return res.status(404).json({
        message: "Product not found",
      });
    }

    if (parsedQuantity > product.stockQuantity) {
      return res.status(400).json({
        message: "Requested quantity is not available",
      });
    }

    const normalizedProductId = String(product._id);

    // Retry optimistic concurrency conflicts cleanly when concurrent clicks add items.
    for (let attempt = 0; attempt < 3; attempt += 1) {
      let cart = await Cart.findOne({
        user: req.user._id,
      });

      if (!cart) {
        cart = await Cart.findOneAndUpdate(
          { user: req.user._id },
          { $setOnInsert: { user: req.user._id, items: [] } },
          { upsert: true, new: true }
        );
      }

      const existingItem = cart.items.find(
        (item) => item.product.toString() === normalizedProductId
      );

      if (existingItem) {
        const newQuantity = existingItem.quantity + parsedQuantity;

        if (newQuantity > product.stockQuantity) {
          return res.status(400).json({
            message: "Requested quantity exceeds available stock",
          });
        }

        existingItem.quantity = newQuantity;
      } else {
        cart.items.push({
          product: productId,
          quantity: parsedQuantity,
        });
      }

      try {
        await cart.save();
        await cart.populate(CART_POPULATE);

        return res.status(200).json({
          message: "Product added to cart successfully",
          cart: formatCart(cart),
        });
      } catch (saveError) {
        if (saveError?.name === "VersionError" && attempt < 2) {
          continue;
        }
        throw saveError;
      }
    }
  } catch (error) {
    console.error("Add to cart error:", error);

    return res.status(500).json({
      message: "Failed to add product to cart",
    });
  }
};

// PUT: Update product quantity
const updateCartItem = async (req, res) => {
  try {
    const { productId } = req.params;
    const { quantity } = req.body || {};

    if (!mongoose.isValidObjectId(productId)) {
      return res.status(400).json({
        message: "Invalid product ID",
      });
    }

    const parsedQuantity =
      typeof quantity === "boolean" ? NaN : Number(quantity);

    if (
      !Number.isInteger(parsedQuantity) ||
      parsedQuantity < 1
    ) {
      return res.status(400).json({
        message: "Quantity must be a positive integer",
      });
    }

    const cart = await Cart.findOne({
      user: req.user._id,
    });

    if (!cart) {
      return res.status(404).json({
        message: "Cart not found",
      });
    }

    const cartItem = cart.items.find(
      (item) => item.product.toString() === productId.toLowerCase()
    );

    if (!cartItem) {
      return res.status(404).json({
        message: "Product not found in cart",
      });
    }

    const product = await Product.findOne({
      _id: productId,
      isActive: true,
    });

    if (!product) {
      return res.status(404).json({
        message: "Product is no longer available",
      });
    }

    if (parsedQuantity > product.stockQuantity) {
      return res.status(400).json({
        message: "Requested quantity exceeds available stock",
      });
    }

    cartItem.quantity = parsedQuantity;

    await cart.save();

    await cart.populate(CART_POPULATE);

    return res.status(200).json({
      message: "Cart quantity updated successfully",
      cart: formatCart(cart),
    });
  } catch (error) {
    console.error("Update cart error:", error);

    return res.status(500).json({
      message: "Failed to update cart",
    });
  }
};

// DELETE: Remove one product from cart
const removeCartItem = async (req, res) => {
  try {
    const { productId } = req.params;

    if (!mongoose.isValidObjectId(productId)) {
      return res.status(400).json({
        message: "Invalid product ID",
      });
    }

    const cart = await Cart.findOne({
      user: req.user._id,
    });

    if (!cart) {
      return res.status(404).json({
        message: "Cart not found",
      });
    }

    const originalLength = cart.items.length;

    cart.items = cart.items.filter(
      (item) => item.product.toString() !== productId.toLowerCase()
    );

    if (cart.items.length === originalLength) {
      return res.status(404).json({
        message: "Product not found in cart",
      });
    }

    await cart.save();

    await cart.populate(CART_POPULATE);

    return res.status(200).json({
      message: "Product removed from cart",
      cart: formatCart(cart),
    });
  } catch (error) {
    console.error("Remove cart item error:", error);

    return res.status(500).json({
      message: "Failed to remove product from cart",
    });
  }
};

// DELETE: Clear entire cart
const clearCart = async (req, res) => {
  try {
    const cart = await Cart.findOne({
      user: req.user._id,
    });

    if (!cart) {
      return res.status(200).json({
        message: "Cart is already empty",
      });
    }

    cart.items = [];

    await cart.save();

    return res.status(200).json({
      message: "Cart cleared successfully",
    });
  } catch (error) {
    console.error("Clear cart error:", error);

    return res.status(500).json({
      message: "Failed to clear cart",
    });
  }
};

module.exports = {
  getCart,
  addToCart,
  updateCartItem,
  removeCartItem,
  clearCart,
};
