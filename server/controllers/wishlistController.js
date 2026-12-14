const mongoose = require("mongoose");
const Wishlist = require("../models/Wishlist");
const Product = require("../models/Product");

const WISHLIST_PRODUCT_SELECT =
  "name brand price originalPrice images rating numReviews stockQuantity isActive";

const formatWishlist = (wishlist) => {
  const availableProducts = (wishlist?.products || []).filter(
    (product) => product && product.isActive
  );

  return {
    _id: wishlist?._id,
    products: availableProducts,
    totalProducts: availableProducts.length,
  };
};

// GET: View wishlist
const getWishlist = async (req, res) => {
  try {
    const wishlist = await Wishlist.findOne({
      user: req.user._id,
    }).populate("products", WISHLIST_PRODUCT_SELECT);

    if (!wishlist) {
      return res.status(200).json({
        message: "Wishlist is empty",
        wishlist: {
          products: [],
          totalProducts: 0,
        },
      });
    }

    return res.status(200).json({
      message: "Wishlist fetched successfully",
      wishlist: formatWishlist(wishlist),
    });
  } catch (error) {
    console.error("Get wishlist error:", error);

    return res.status(500).json({
      message: "Failed to fetch wishlist",
    });
  }
};

// POST: Add product to wishlist
const addToWishlist = async (req, res) => {
  try {
    const { productId } = req.body || {};

    if (!mongoose.isValidObjectId(productId)) {
      return res.status(400).json({
        message: "Invalid product ID",
      });
    }

    const product = await Product.findOne({
      _id: productId,
      isActive: true,
    });

    if (!product) {
      return res.status(404).json({
        message: "Product not found or unavailable",
      });
    }

    const normalizedProductId = String(product._id);
    const wishlist = await Wishlist.findOneAndUpdate(
      { user: req.user._id },
      { $setOnInsert: { user: req.user._id, products: [] } },
      { upsert: true, new: true }
    );

    const alreadyExists = wishlist.products.some(
      (id) => id.toString() === normalizedProductId
    );

    if (alreadyExists) {
      await wishlist.populate("products", WISHLIST_PRODUCT_SELECT);
      return res.status(409).json({
        message: "Product is already in your wishlist",
        wishlist: formatWishlist(wishlist),
      });
    }

    wishlist.products.push(productId);

    await wishlist.save();

    await wishlist.populate("products", WISHLIST_PRODUCT_SELECT);

    return res.status(201).json({
      message: "Product added to wishlist successfully",
      wishlist: formatWishlist(wishlist),
    });
  } catch (error) {
    console.error("Add wishlist error:", error);

    return res.status(500).json({
      message: "Failed to add product to wishlist",
    });
  }
};

// DELETE: Remove product from wishlist
const removeFromWishlist = async (req, res) => {
  try {
    const { productId } = req.params;

    if (!mongoose.isValidObjectId(productId)) {
      return res.status(400).json({
        message: "Invalid product ID",
      });
    }

    const wishlist = await Wishlist.findOne({
      user: req.user._id,
    });

    if (!wishlist) {
      return res.status(404).json({
        message: "Wishlist not found",
      });
    }

    const originalLength = wishlist.products.length;

    wishlist.products = wishlist.products.filter(
      (id) => id.toString() !== productId.toLowerCase()
    );

    if (wishlist.products.length === originalLength) {
      return res.status(404).json({
        message: "Product not found in wishlist",
      });
    }

    await wishlist.save();
    await wishlist.populate("products", WISHLIST_PRODUCT_SELECT);

    return res.status(200).json({
      message: "Product removed from wishlist successfully",
      wishlist: formatWishlist(wishlist),
    });
  } catch (error) {
    console.error("Remove wishlist error:", error);

    return res.status(500).json({
      message: "Failed to remove product from wishlist",
    });
  }
};

module.exports = {
  getWishlist,
  addToWishlist,
  removeFromWishlist,
};
