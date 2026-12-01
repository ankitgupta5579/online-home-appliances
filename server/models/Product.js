const mongoose = require("mongoose");

const productSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: [true, "Product name is required"],
            trim: true,
            maxlength: 150
        },

        slug: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true
        },

        brand: {
            type: String,
            required: [true, "Brand is required"],
            trim: true
        },

        category: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Category",
            required: [true, "Category is required"]
        },

        description: {
            type: String,
            required: [true, "Description is required"]
        },

        price: {
            type: Number,
            required: [true, "Selling price is required"],
            min: 0
        },

        originalPrice: {
            type: Number,
            required: [true, "Original price is required"],
            min: 0
        },

        images: [
            {
                url: {
                    type: String,
                    required: true
                },
                publicId: {
                    type: String
                },
                altText: {
                    type: String,
                    trim: true
                }
            }
        ],

        specifications: {
            type: Map,
            of: String,
            default: {}
        },

        stockQuantity: {
            type: Number,
            default: 0,
            min: 0
        },

        rating: {
            type: Number,
            default: 0,
            min: 0,
            max: 5
        },

        numReviews: {
            type: Number,
            default: 0,
            min: 0
        },

        isFeatured: {
            type: Boolean,
            default: false
        },

        isActive: {
            type: Boolean,
            default: true
        },

        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User"
        }
    },
    {
        timestamps: true
    }
);

productSchema.index({ category: 1, isActive: 1 });
productSchema.index({ brand: 1 });
productSchema.index({ isFeatured: 1 });

const Product = mongoose.model("Product", productSchema);

module.exports = Product;
