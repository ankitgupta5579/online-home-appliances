const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },

    password: {
      type: String,
      required: true,
      minlength: 8
    },

    phone: {
      type: String,
      trim: true
    },

    role: {
      type: String,
      enum: ["customer", "admin"],
      default: "customer"
    },

    // Admin can activate or suspend customer accounts
    isActive: {
      type: Boolean,
      default: true
    },

    // Password reset & session invalidation fields
    resetPasswordToken: {
      type: String,
      default: null,
      select: false
    },

    resetPasswordExpires: {
      type: Date,
      default: null,
      select: false
    },

    tokenVersion: {
      type: Number,
      default: 0
    },

    passwordChangedAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

userSchema.index({ resetPasswordToken: 1 }, { sparse: true });

const User = mongoose.model("User", userSchema);

module.exports = User;
