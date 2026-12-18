
const mongoose = require("mongoose");
const Category = require("../models/Category");
const Product = require("../models/Product");
const {
    getCached,
    setCached,
    clearStoreCache
} = require("../utils/storeCache");

// Generate URL-friendly slug
const generateSlug = (name) => {
    return name
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
};

// CREATE CATEGORY (Admin)
const createCategory = async (req, res) => {
    try {
        const { name, description, image } = req.body || {};

        if (typeof name !== "string" || !name.trim()) {
            return res.status(400).json({
                message: "Category name is required"
            });
        }

        const slug = generateSlug(name);
        if (!slug) {
            return res.status(400).json({
                message: "Category name must contain alphanumeric characters"
            });
        }

        const existingCategory = await Category.findOne({
            $or: [
                { name: name.trim() },
                { slug }
            ]
        });

        if (existingCategory) {
            if (!existingCategory.isActive) {
                existingCategory.name = name.trim();
                existingCategory.slug = slug;
                existingCategory.isActive = true;
                if (description !== undefined) {
                    existingCategory.description = description;
                }
                if (image !== undefined) {
                    existingCategory.image = image;
                }
                await existingCategory.save();
                clearStoreCache();
                return res.status(200).json({
                    message: "Category restored successfully",
                    category: existingCategory
                });
            }

            return res.status(409).json({
                message: "Category already exists"
            });
        }

        const category = await Category.create({
            name: name.trim(),
            slug,
            description,
            image
        });

        clearStoreCache();

        return res.status(201).json({
            message: "Category created successfully",
            category
        });

    } catch (error) {
        console.error("Create Category Error:", error);

        if (error.code === 11000) {
            return res.status(409).json({
                message: "Category already exists"
            });
        }

        if (error.name === "ValidationError") {
            return res.status(400).json({
                message: "Invalid category details"
            });
        }

        return res.status(500).json({
            message: "Server error while creating category"
        });
    }
};


// GET ALL ACTIVE CATEGORIES (Public)
const getAllCategories = async (req, res) => {
    try {
        const cachedCategories = getCached("categories");
        if (cachedCategories) {
            return res.status(200).json(cachedCategories);
        }

        const categories = await Category.aggregate([
            { $match: { isActive: true } },
            {
                $lookup: {
                    from: Product.collection.name,
                    let: { categoryId: "$_id" },
                    pipeline: [
                        {
                            $match: {
                                $expr: {
                                    $and: [
                                        { $eq: ["$category", "$$categoryId"] },
                                        { $eq: ["$isActive", true] }
                                    ]
                                }
                            }
                        },
                        { $count: "count" }
                    ],
                    as: "productStats"
                }
            },
            {
                $addFields: {
                    productCount: {
                        $ifNull: [{ $arrayElemAt: ["$productStats.count", 0] }, 0]
                    }
                }
            },
            { $project: { productStats: 0, __v: 0 } },
            { $sort: { name: 1 } }
        ]);

        const payload = {
            message: "Categories fetched successfully",
            totalCategories: categories.length,
            categories
        };

        setCached("categories", payload, 60 * 1000);

        return res.status(200).json(payload);

    } catch (error) {
        console.error("Get Categories Error:", error);

        return res.status(500).json({
            message: "Server error while fetching categories"
        });
    }
};


// GET SINGLE CATEGORY (Public)
const getCategoryById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                message: "Invalid category ID"
            });
        }

        const category = await Category.findOne({
            _id: id,
            isActive: true
        });

        if (!category) {
            return res.status(404).json({
                message: "Category not found"
            });
        }

        return res.status(200).json({
            message: "Category fetched successfully",
            category
        });

    } catch (error) {
        console.error("Get Category Error:", error);

        return res.status(500).json({
            message: "Server error while fetching category"
        });
    }
};


// UPDATE CATEGORY (Admin)
const updateCategory = async (req, res) => {
    try {
        const { id } = req.params;
        const { name, description, image } = req.body || {};

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                message: "Invalid category ID"
            });
        }

        const category = await Category.findById(id);

        if (!category || !category.isActive) {
            return res.status(404).json({
                message: "Category not found"
            });
        }

        if (name !== undefined) {
            if (typeof name !== "string" || !name.trim()) {
                return res.status(400).json({
                    message: "Category name cannot be empty"
                });
            }

            const nextSlug = generateSlug(name);
            if (!nextSlug) {
                return res.status(400).json({
                    message: "Category name must contain alphanumeric characters"
                });
            }

            category.name = name.trim();
            category.slug = nextSlug;
        }

        if (description !== undefined) {
            category.description = description;
        }

        if (image !== undefined) {
            category.image = image;
        }

        await category.save();
        clearStoreCache();

        return res.status(200).json({
            message: "Category updated successfully",
            category
        });

    } catch (error) {
        console.error("Update Category Error:", error);

        if (error.code === 11000) {
            return res.status(409).json({
                message: "Category name already exists"
            });
        }

        if (error.name === "ValidationError") {
            return res.status(400).json({
                message: error.message
            });
        }

        return res.status(500).json({
            message: "Server error while updating category"
        });
    }
};


// DEACTIVATE CATEGORY (Admin)
const deleteCategory = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                message: "Invalid category ID"
            });
        }

        const category = await Category.findById(id);

        if (!category || !category.isActive) {
            return res.status(404).json({
                message: "Category not found"
            });
        }

        const activeProductCount = await Product.countDocuments({
            category: category._id,
            isActive: true
        });

        if (activeProductCount > 0) {
            return res.status(409).json({
                message: "Cannot remove a category that still has active products"
            });
        }

        category.isActive = false;

        await category.save();
        clearStoreCache();

        return res.status(200).json({
            message: "Category deactivated successfully"
        });

    } catch (error) {
        console.error("Delete Category Error:", error);

        return res.status(500).json({
            message: "Server error while deactivating category"
        });
    }
};


module.exports = {
    createCategory,
    getAllCategories,
    getCategoryById,
    updateCategory,
    deleteCategory
};
