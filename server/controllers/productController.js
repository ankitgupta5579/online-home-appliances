
const mongoose = require("mongoose");
const Product = require("../models/Product");

// Generate URL-friendly slug
const generateSlug = (name) => {
    return name
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
};

// CREATE PRODUCT (Admin)
const createProduct = async (req, res) => {
    try {
        const {
            name,
            brand,
            category,
            description,
            price,
            originalPrice,
            images,
            specifications,
            stockQuantity,
            isFeatured
        } = req.body;

        // Validate required fields
        if (
            !name ||
            !brand ||
            !category ||
            !description ||
            price === undefined ||
            originalPrice === undefined
        ) {
            return res.status(400).json({
                message: "Please provide all required product fields"
            });
        }

        if (!mongoose.isValidObjectId(category)) {
            return res.status(400).json({
                message: "Invalid category ID"
            });
        }

        if (
            !Number.isFinite(Number(price)) ||
            !Number.isFinite(Number(originalPrice)) ||
            Number(price) < 0 ||
            Number(originalPrice) < 0
        ) {
            return res.status(400).json({
                message: "Please provide valid product prices"
            });
        }

        const slug = generateSlug(name);

        // Check for duplicate slug
        const existingProduct = await Product.findOne({ slug });

        if (existingProduct) {
            return res.status(409).json({
                message: "A product with this name already exists"
            });
        }

        const product = await Product.create({
            name,
            slug,
            brand,
            category,
            description,
            price,
            originalPrice,
            images: images || [],
            specifications: specifications || {},
            stockQuantity: stockQuantity ?? 0,
            isFeatured: isFeatured ?? false,
            createdBy: req.user._id
        });

        return res.status(201).json({
            message: "Product created successfully",
            product
        });

    } catch (error) {
        console.error("Create Product Error:", error);

        if (error.code === 11000) {
            return res.status(409).json({
                message: "Product slug already exists"
            });
        }

        if (error.name === "ValidationError") {
            return res.status(400).json({
                message: error.message
            });
        }

        return res.status(500).json({
            message: "Server error while creating product"
        });
    }
};


// GET ALL ACTIVE PRODUCTS (Public)
const getAllProducts = async (req, res) => {
    try {
        const {
            keyword,
            category,
            brand,
            minPrice,
            maxPrice,
            sort,
            page = 1,
            limit = 12
        } = req.query;

        const filter = {
            isActive: true
        };

        // Search by product name or brand
        if (keyword && keyword.trim()) {
            const escapedKeyword = keyword.trim().replace(
                /[.*+?^${}()|[\]\\]/g,
                "\\$&"
            );

            const searchRegex = new RegExp(escapedKeyword, "i");

            filter.$or = [
                { name: searchRegex },
                { brand: searchRegex }
            ];
        }

        // Filter by category
        if (category) {
            if (!mongoose.isValidObjectId(category)) {
                return res.status(400).json({
                    message: "Invalid category ID"
                });
            }

            filter.category = category;
        }

        // Filter by brand
        if (brand) {
            filter.brand = {
                $regex: `^${brand.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
                $options: "i"
            };
        }

        // Price filtering
        if (minPrice !== undefined || maxPrice !== undefined) {
            const min = minPrice === undefined ? 0 : Number(minPrice);
            const max = maxPrice === undefined ? Infinity : Number(maxPrice);

            if (
                !Number.isFinite(min) ||
                min < 0 ||
                (!Number.isFinite(max) && max !== Infinity) ||
                max < min
            ) {
                return res.status(400).json({
                    message: "Invalid price range"
                });
            }

            filter.price = {
                $gte: min
            };

            if (max !== Infinity) {
                filter.price.$lte = max;
            }
        }

        // Pagination validation
        const currentPage = Number(page);
        const pageSize = Number(limit);

        if (
            !Number.isInteger(currentPage) ||
            !Number.isInteger(pageSize) ||
            currentPage < 1 ||
            pageSize < 1 ||
            pageSize > 100
        ) {
            return res.status(400).json({
                message: "Invalid pagination values"
            });
        }

        // Sorting
        let sortOption = { createdAt: -1 };

        if (sort === "price_asc") {
            sortOption = { price: 1 };
        } else if (sort === "price_desc") {
            sortOption = { price: -1 };
        } else if (sort === "newest") {
            sortOption = { createdAt: -1 };
        } else if (sort === "rating") {
            sortOption = { rating: -1 };
        }

        const totalProducts = await Product.countDocuments(filter);

        const products = await Product.find(filter)
            .populate("category", "name")
            .sort(sortOption)
            .skip((currentPage - 1) * pageSize)
            .limit(pageSize);

        return res.status(200).json({
            message: "Products fetched successfully",
            currentPage,
            totalPages: Math.ceil(totalProducts / pageSize),
            totalProducts,
            products
        });

    } catch (error) {
        console.error("Get Products Error:", error);

        return res.status(500).json({
            message: "Server error while fetching products"
        });
    }
};


// GET FEATURED PRODUCTS (Public)
const getFeaturedProducts = async (req, res) => {
    try {
        const products = await Product.find({
            isActive: true,
            isFeatured: true
        })
            .populate("category", "name")
            .sort({ createdAt: -1 })
            .limit(8);

        return res.status(200).json({
            message: "Featured products fetched successfully",
            totalProducts: products.length,
            products
        });

    } catch (error) {
        console.error("Get Featured Products Error:", error);

        return res.status(500).json({
            message: "Server error while fetching featured products"
        });
    }
};


// GET SINGLE PRODUCT (Public)
const getProductById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                message: "Invalid product ID"
            });
        }

        const product = await Product.findOne({
            _id: id,
            isActive: true
        }).populate("category", "name");

        if (!product) {
            return res.status(404).json({
                message: "Product not found"
            });
        }

        return res.status(200).json({
            message: "Product fetched successfully",
            product
        });

    } catch (error) {
        console.error("Get Product Error:", error);

        return res.status(500).json({
            message: "Server error while fetching product"
        });
    }
};


// UPDATE PRODUCT (Admin)
const updateProduct = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                message: "Invalid product ID"
            });
        }

        const product = await Product.findById(id);

        if (!product || !product.isActive) {
            return res.status(404).json({
                message: "Product not found"
            });
        }

        // Only allow these fields to be updated
        const allowedFields = [
            "name",
            "brand",
            "category",
            "description",
            "price",
            "originalPrice",
            "images",
            "specifications",
            "stockQuantity",
            "isFeatured"
        ];

        allowedFields.forEach((field) => {
            if (req.body[field] !== undefined) {
                product[field] = req.body[field];
            }
        });

        // Regenerate slug when name changes
        if (req.body.name !== undefined) {
            product.slug = generateSlug(req.body.name);
        }

        await product.save();

        return res.status(200).json({
            message: "Product updated successfully",
            product
        });

    } catch (error) {
        console.error("Update Product Error:", error);

        if (error.code === 11000) {
            return res.status(409).json({
                message: "Product name already exists"
            });
        }

        if (error.name === "ValidationError") {
            return res.status(400).json({
                message: error.message
            });
        }

        return res.status(500).json({
            message: "Server error while updating product"
        });
    }
};


// DEACTIVATE PRODUCT (Admin)
const deleteProduct = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                message: "Invalid product ID"
            });
        }

        const product = await Product.findById(id);

        if (!product || !product.isActive) {
            return res.status(404).json({
                message: "Product not found"
            });
        }

        // Soft delete: preserve historical order references
        product.isActive = false;

        await product.save();

        return res.status(200).json({
            message: "Product deactivated successfully"
        });

    } catch (error) {
        console.error("Delete Product Error:", error);

        return res.status(500).json({
            message: "Server error while deleting product"
        });
    }
};


// Export all controllers
module.exports = {
    createProduct,
    getAllProducts,
    getFeaturedProducts,
    getProductById,
    updateProduct,
    deleteProduct
};
