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
      required: function () {
        return this.authProvider !== "google";
      },
      minlength: 8
    },

    authProvider: {
      type: String,
      enum: ["local", "google"],
      default: "local"
    },

    firebaseUid: {
      type: String,
      default: undefined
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
userSchema.index(
  { firebaseUid: 1 },
  {
    unique: true,
    partialFilterExpression: { firebaseUid: { $type: "string" } }
  }
);

const User = mongoose.model("User", userSchema);

module.exports = User;
