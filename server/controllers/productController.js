const mongoose = require("mongoose");
const Product = require("../models/Product");
const Category = require("../models/Category");
const {
    getCached,
    setCached,
    clearStoreCache
} = require("../utils/storeCache");

// Generate URL-friendly slug
const generateSlug = (name) => {
    return String(name || "")
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
};

const escapeRegex = (value) =>
    String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Resolve category input (ObjectId, name, or slug; comma-separated supported)
const resolveCategoryIds = async (categoryInput) => {
    const tokens = (Array.isArray(categoryInput) ? categoryInput : String(categoryInput).split(","))
        .map((v) => String(v || "").trim())
        .filter(Boolean);

    if (tokens.length === 0) return [];

    const objectIds = tokens.filter((t) => mongoose.isValidObjectId(t));
    const namesOrSlugs = tokens.filter((t) => !mongoose.isValidObjectId(t));

    const matchedIds = [...objectIds];

    if (namesOrSlugs.length > 0) {
        const orClauses = namesOrSlugs.flatMap((token) => [
            { slug: token.toLowerCase() },
            { name: new RegExp(`^${escapeRegex(token)}$`, "i") }
        ]);
        const categories = await Category.find({
            isActive: true,
            $or: orClauses
        })
            .select("_id")
            .lean();

        categories.forEach((cat) => matchedIds.push(cat._id));
    }

    return matchedIds;
};

// Resolve single category value to an existing active Category ObjectId
const resolveSingleCategoryId = async (categoryValue) => {
    if (!categoryValue) return null;

    if (mongoose.isValidObjectId(categoryValue)) {
        const cat = await Category.findOne({ _id: categoryValue, isActive: true }).select("_id");
        return cat ? cat._id : null;
    }

    const token = String(categoryValue).trim();
    if (!token) return null;

    const cat = await Category.findOne({
        isActive: true,
        $or: [
            { slug: token.toLowerCase() },
            { name: new RegExp(`^${escapeRegex(token)}$`, "i") }
        ]
    }).select("_id");

    return cat ? cat._id : null;
};

const normalizeImages = (images) => {
    if (!Array.isArray(images)) return [];
    return images
        .map((img) => {
            if (typeof img === "string") {
                const url = img.trim();
                if (!url || url.startsWith("blob:")) return null;
                return { url, publicId: "", altText: "" };
            }
            if (img && typeof img === "object" && typeof img.url === "string") {
                const url = img.url.trim();
                if (!url || url.startsWith("blob:")) return null;
                return {
                    url,
                    publicId: typeof img.publicId === "string" ? img.publicId.trim() : "",
                    altText: typeof img.altText === "string" ? img.altText.trim() : ""
                };
            }
            return null;
        })
        .filter(Boolean);
};

const sanitizeSpecifications = (specs) => {
    if (!specs || typeof specs !== "object" || Array.isArray(specs)) return {};
    const clean = {};
    for (const [k, v] of Object.entries(specs)) {
        const key = String(k || "").trim();
        const val = String(v ?? "").trim();
        if (key && val) {
            clean[key] = val;
        }
    }
    return clean;
};

// CREATE PRODUCT (Admin)
const createProduct = async (req, res) => {
    try {
        const {
            name,
            brand,
            modelNumber,
            sku,
            category,
            description,
            price,
            originalPrice,
            images,
            specifications,
            stockQuantity,
            isFeatured,
            isActive
        } = req.body || {};

        // Validate required fields
        if (
            typeof name !== "string" || !name.trim() ||
            typeof brand !== "string" || !brand.trim() ||
            !category ||
            typeof description !== "string" || !description.trim() ||
            price === undefined ||
            originalPrice === undefined
        ) {
            return res.status(400).json({
                message: "Please provide all required product fields"
            });
        }

        const resolvedCategoryId = await resolveSingleCategoryId(category);
        if (!resolvedCategoryId) {
            return res.status(400).json({
                message: "Invalid or inactive category"
            });
        }

        const parsedPrice = Number(price);
        const parsedOriginalPrice = Number(originalPrice);

        if (
            !Number.isFinite(parsedPrice) ||
            !Number.isFinite(parsedOriginalPrice) ||
            parsedPrice < 0 ||
            parsedOriginalPrice < 0
        ) {
            return res.status(400).json({
                message: "Please provide valid product prices"
            });
        }

        const parsedStock = stockQuantity === undefined ? 0 : Number(stockQuantity);
        if (!Number.isInteger(parsedStock) || parsedStock < 0) {
            return res.status(400).json({
                message: "Stock quantity must be a non-negative integer"
            });
        }

        const slug = generateSlug(name);
        if (!slug) {
            return res.status(400).json({
                message: "Product name must contain alphanumeric characters"
            });
        }

        const normalizedSku =
            typeof sku === "string" && sku.trim()
                ? sku.trim().toUpperCase()
                : undefined;
        const normalizedModelNumber =
            typeof modelNumber === "string" && modelNumber.trim()
                ? modelNumber.trim()
                : undefined;

        // Check for duplicate slug or SKU
        const dupFilter = normalizedSku
            ? { $or: [{ slug }, { sku: normalizedSku }] }
            : { slug };
        const existingProduct = await Product.findOne(dupFilter);

        if (existingProduct) {
            return res.status(409).json({
                message:
                    normalizedSku && existingProduct.sku === normalizedSku
                        ? "A product with this SKU already exists"
                        : "A product with this name already exists"
            });
        }

        const product = await Product.create({
            name: name.trim(),
            slug,
            brand: brand.trim(),
            ...(normalizedModelNumber ? { modelNumber: normalizedModelNumber } : {}),
            ...(normalizedSku ? { sku: normalizedSku } : {}),
            category: resolvedCategoryId,
            description: description.trim(),
            price: parsedPrice,
            originalPrice: parsedOriginalPrice,
            images: normalizeImages(images),
            specifications: sanitizeSpecifications(specifications),
            stockQuantity: parsedStock,
            isFeatured: Boolean(isFeatured),
            isActive: isActive === undefined ? true : Boolean(isActive),
            createdBy: req.user._id
        });

        await product.populate("category", "name slug");
        clearStoreCache();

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


// GET ALL PRODUCTS (Public; admins may pass includeInactive=true)
const getAllProducts = async (req, res) => {
    try {
        const {
            keyword,
            search,
            category,
            brand,
            minPrice,
            maxPrice,
            minRating,
            sort,
            includeInactive,
            page = 1,
            limit = 12
        } = req.query;

        const isAdminRequest = req.user?.role === "admin";
        const filter = {};

        if (!(isAdminRequest && includeInactive === "true")) {
            filter.isActive = true;
        }

        // Search by product name, brand, or description
        const searchText = typeof keyword === "string" && keyword.trim()
            ? keyword.trim()
            : typeof search === "string" && search.trim()
                ? search.trim()
                : "";

        if (searchText) {
            const searchRegex = new RegExp(escapeRegex(searchText), "i");
            filter.$or = [
                { name: searchRegex },
                { brand: searchRegex },
                { modelNumber: searchRegex },
                { sku: searchRegex },
                { description: searchRegex }
            ];
        }

        // Filter by category (accepts ObjectId, name, or slug)
        if (typeof category === "string" && category.trim()) {
            const categoryIds = await resolveCategoryIds(category);
            if (categoryIds.length === 0) {
                return res.status(200).json({
                    message: "Products fetched successfully",
                    currentPage: 1,
                    totalPages: 1,
                    totalProducts: 0,
                    availableBrands: (await Product.distinct("brand", { isActive: true })).filter(Boolean).sort(),
                    products: []
                });
            }
            filter.category = categoryIds.length === 1 ? categoryIds[0] : { $in: categoryIds };
        }

        // Filter by brand (single or comma-separated)
        if (typeof brand === "string" && brand.trim()) {
            const brandTokens = brand.split(",").map((b) => b.trim()).filter(Boolean);
            if (brandTokens.length === 1) {
                filter.brand = {
                    $regex: `^${escapeRegex(brandTokens[0])}$`,
                    $options: "i"
                };
            } else if (brandTokens.length > 1) {
                filter.brand = {
                    $in: brandTokens.map((b) => new RegExp(`^${escapeRegex(b)}$`, "i"))
                };
            }
        }

        // Price filtering
        const hasMin = minPrice !== undefined && minPrice !== "";
        const hasMax = maxPrice !== undefined && maxPrice !== "" && maxPrice !== "Infinity";

        if (hasMin || hasMax) {
            const min = hasMin ? Number(minPrice) : 0;
            const max = hasMax ? Number(maxPrice) : Infinity;

            if (
                !Number.isFinite(min) ||
                min < 0 ||
                (hasMax && !Number.isFinite(max)) ||
                max < min
            ) {
                return res.status(400).json({
                    message: "Invalid price range"
                });
            }

            filter.price = { $gte: min };
            if (max !== Infinity) {
                filter.price.$lte = max;
            }
        }

        // Minimum rating filtering
        if (minRating !== undefined && minRating !== "") {
            const parsedMinRating = Number(minRating);
            if (!Number.isFinite(parsedMinRating) || parsedMinRating < 0 || parsedMinRating > 5) {
                return res.status(400).json({
                    message: "Invalid rating filter"
                });
            }
            if (parsedMinRating > 0) {
                filter.rating = { $gte: parsedMinRating };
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
            sortOption = { rating: -1, numReviews: -1 };
        } else if (sort === "popularity") {
            sortOption = { numReviews: -1, rating: -1, createdAt: -1 };
        }

        const cachedBrands = getCached("availableBrands");
        const [totalProducts, products, rawBrands] = await Promise.all([
            Product.countDocuments(filter),
            Product.find(filter)
                .select("-description -__v")
                .populate("category", "name slug")
                .sort(sortOption)
                .skip((currentPage - 1) * pageSize)
                .limit(pageSize)
                .lean(),
            cachedBrands
                ? Promise.resolve(cachedBrands)
                : Product.distinct("brand", { isActive: true })
        ]);

        const availableBrands = Array.isArray(rawBrands)
            ? rawBrands.filter(Boolean).sort()
            : [];
        if (!cachedBrands) {
            setCached("availableBrands", availableBrands, 60 * 1000);
        }

        return res.status(200).json({
            message: "Products fetched successfully",
            currentPage,
            totalPages: Math.max(1, Math.ceil(totalProducts / pageSize)),
            totalProducts,
            availableBrands,
            products
        });

    } catch (error) {
        console.error("Get Products Error:", error);

        return res.status(500).json({
            message: "Server error while fetching products"
        });
    }
};


// GET FEATURED & STOREFRONT HOME PRODUCTS (Public)
const getFeaturedProducts = async (req, res) => {
    try {
        const cachedPayload = getCached("featuredProducts");
        if (cachedPayload) {
            return res.status(200).json(cachedPayload);
        }

        const cachedBrands = getCached("availableBrands");
        const cardSelect = "-description -__v";
        const [featured, bestSellers, trending, offers, recommended, rawBrands] = await Promise.all([
            Product.find({ isActive: true, isFeatured: true })
                .select(cardSelect)
                .populate("category", "name slug")
                .sort({ createdAt: -1 })
                .limit(8)
                .lean(),
            Product.find({ isActive: true })
                .select(cardSelect)
                .populate("category", "name slug")
                .sort({ numReviews: -1, rating: -1, createdAt: -1 })
                .limit(4)
                .lean(),
            Product.find({ isActive: true })
                .select(cardSelect)
                .populate("category", "name slug")
                .sort({ createdAt: -1 })
                .limit(8)
                .lean(),
            Product.find({
                isActive: true,
                $expr: { $gt: ["$originalPrice", "$price"] }
            })
                .select(cardSelect)
                .populate("category", "name slug")
                .sort({ createdAt: -1 })
                .limit(4)
                .lean(),
            Product.find({ isActive: true })
                .select(cardSelect)
                .populate("category", "name slug")
                .sort({ rating: -1, numReviews: -1 })
                .limit(4)
                .lean(),
            cachedBrands
                ? Promise.resolve(cachedBrands)
                : Product.distinct("brand", { isActive: true }),
        ]);

        const availableBrands = Array.isArray(rawBrands)
            ? rawBrands.filter(Boolean).sort()
            : [];
        if (!cachedBrands) {
            setCached("availableBrands", availableBrands, 60 * 1000);
        }

        const products = featured.length > 0 ? featured : trending;

        const payload = {
            message: "Featured products fetched successfully",
            totalProducts: products.length,
            products,
            featured: products,
            bestSellers,
            trending,
            offers,
            recommended,
            availableBrands
        };

        setCached("featuredProducts", payload, 60 * 1000);

        return res.status(200).json(payload);

    } catch (error) {
        console.error("Get Featured Products Error:", error);

        return res.status(500).json({
            message: "Server error while fetching featured products"
        });
    }
};


// GET SINGLE PRODUCT (Public; admins can view inactive products for editing)
const getProductById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                message: "Invalid product ID"
            });
        }

        const isAdminRequest = req.user?.role === "admin";
        const query = { _id: id };
        if (!isAdminRequest) {
            query.isActive = true;
        }

        const product = await Product.findOne(query)
            .select("-__v")
            .populate("category", "name slug")
            .lean();

        if (!product) {
            return res.status(404).json({
                message: "Product not found"
            });
        }

        const related = product.category?._id
            ? await Product.find({
                _id: { $ne: product._id },
                category: product.category._id,
                isActive: true
            })
                .select("-description -__v")
                .populate("category", "name slug")
                .sort({ rating: -1, createdAt: -1 })
                .limit(4)
                .lean()
            : [];

        return res.status(200).json({
            message: "Product fetched successfully",
            product,
            related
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

        if (!product) {
            return res.status(404).json({
                message: "Product not found"
            });
        }

        if (req.body.category !== undefined) {
            const resolvedCategoryId = await resolveSingleCategoryId(req.body.category);
            if (!resolvedCategoryId) {
                return res.status(400).json({
                    message: "Invalid or inactive category"
                });
            }
            product.category = resolvedCategoryId;
        }

        if (req.body?.name !== undefined) {
            if (typeof req.body.name !== "string" || !req.body.name.trim()) {
                return res.status(400).json({
                    message: "Product name cannot be empty"
                });
            }
            const nextSlug = generateSlug(req.body.name);
            if (!nextSlug) {
                return res.status(400).json({
                    message: "Product name must contain alphanumeric characters"
                });
            }
            product.name = req.body.name.trim();
            product.slug = nextSlug;
        }

        if (req.body.brand !== undefined) {
            if (typeof req.body.brand !== "string" || !req.body.brand.trim()) {
                return res.status(400).json({
                    message: "Brand cannot be empty"
                });
            }
            product.brand = req.body.brand.trim();
        }

        if (req.body.modelNumber !== undefined) {
            product.modelNumber =
                typeof req.body.modelNumber === "string" && req.body.modelNumber.trim()
                    ? req.body.modelNumber.trim()
                    : undefined;
        }

        if (req.body.sku !== undefined) {
            const nextSku =
                typeof req.body.sku === "string" && req.body.sku.trim()
                    ? req.body.sku.trim().toUpperCase()
                    : undefined;
            if (nextSku && nextSku !== product.sku) {
                const dupSku = await Product.findOne({
                    _id: { $ne: product._id },
                    sku: nextSku
                });
                if (dupSku) {
                    return res.status(409).json({
                        message: "A product with this SKU already exists"
                    });
                }
            }
            product.sku = nextSku;
        }

        if (req.body.description !== undefined) {
            if (typeof req.body.description !== "string" || !req.body.description.trim()) {
                return res.status(400).json({
                    message: "Description cannot be empty"
                });
            }
            product.description = req.body.description.trim();
        }

        if (req.body.price !== undefined) {
            const parsedPrice = Number(req.body.price);
            if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
                return res.status(400).json({ message: "Invalid price" });
            }
            product.price = parsedPrice;
        }

        if (req.body.originalPrice !== undefined) {
            const parsedOriginalPrice = Number(req.body.originalPrice);
            if (!Number.isFinite(parsedOriginalPrice) || parsedOriginalPrice < 0) {
                return res.status(400).json({ message: "Invalid original price" });
            }
            product.originalPrice = parsedOriginalPrice;
        }

        if (req.body.stockQuantity !== undefined) {
            const parsedStock = Number(req.body.stockQuantity);
            if (!Number.isInteger(parsedStock) || parsedStock < 0) {
                return res.status(400).json({ message: "Stock quantity must be a non-negative integer" });
            }
            product.stockQuantity = parsedStock;
        }

        if (req.body.images !== undefined) {
            product.images = normalizeImages(req.body.images);
        }

        if (req.body.specifications !== undefined) {
            product.specifications = sanitizeSpecifications(req.body.specifications);
        }

        if (req.body.isFeatured !== undefined) {
            product.isFeatured = Boolean(req.body.isFeatured);
        }

        if (req.body.isActive !== undefined) {
            product.isActive = Boolean(req.body.isActive);
        }

        await product.save();
        await product.populate("category", "name slug");
        clearStoreCache();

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
        clearStoreCache();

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


module.exports = {
    createProduct,
    getAllProducts,
    getFeaturedProducts,
    getProductById,
    updateProduct,
    deleteProduct
};
