const mongoose = require("mongoose");

const newsletterSubscriberSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    status: {
      type: String,
      enum: ["subscribed", "unsubscribed"],
      default: "subscribed",
    },
    subscribedAt: {
      type: Date,
      default: Date.now,
    },
    unsubscribedAt: {
      type: Date,
      default: null,
    },
    source: {
      type: String,
      trim: true,
      default: "homepage",
    },
    unsubscribeTokenHash: {
      type: String,
      default: null,
      select: false,
    },
    unsubscribeTokenExpiresAt: {
      type: Date,
      default: null,
      select: false,
    },
  },
  { timestamps: true }
);

newsletterSubscriberSchema.index({ status: 1, createdAt: -1 });
newsletterSubscriberSchema.index({ unsubscribeTokenHash: 1 }, { sparse: true });

module.exports = mongoose.model(
  "NewsletterSubscriber",
  newsletterSubscriberSchema
);
