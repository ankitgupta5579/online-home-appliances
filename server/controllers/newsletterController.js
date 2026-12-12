const crypto = require("crypto");
const mongoose = require("mongoose");
const NewsletterSubscriber = require("../models/NewsletterSubscriber");

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UNSUBSCRIBE_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

const hashToken = (rawToken) => {
  return crypto
    .createHash("sha256")
    .update(String(rawToken))
    .digest("hex");
};

const getSigningSecret = () => {
  if (!process.env.JWT_SECRET) {
    throw new Error("Signing secret is not configured");
  }
  return process.env.JWT_SECRET;
};

const signUnsubscribePayload = (payload) => {
  return crypto
    .createHmac("sha256", getSigningSecret())
    .update(`newsletter-unsubscribe:${payload}`)
    .digest("hex");
};

/**
 * Generate a unique, cryptographically signed, expiring unsubscribe token
 * for a subscriber and store only its SHA-256 hash in MongoDB.
 * Ready to be connected to an email service when configured.
 */
const issueUnsubscribeToken = (subscriber) => {
  const nonce = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + UNSUBSCRIBE_TOKEN_TTL_MS);
  const payload = `${subscriber._id}.${expiresAt.getTime()}.${nonce}`;
  const signature = signUnsubscribePayload(payload);
  const rawToken = `${payload}.${signature}`;

  subscriber.unsubscribeTokenHash = hashToken(rawToken);
  subscriber.unsubscribeTokenExpiresAt = expiresAt;

  return rawToken;
};

const buildUnsubscribeUrl = (rawToken) => {
  const origin = (process.env.CLIENT_URL || "http://localhost:5173")
    .split(",")[0]
    .trim()
    .replace(/\/+$/, "");
  return `${origin}/newsletter/unsubscribe?token=${encodeURIComponent(rawToken)}`;
};

const verifySignedUnsubscribeToken = (rawToken) => {
  if (typeof rawToken !== "string") {
    return { valid: false };
  }

  const parts = rawToken.trim().split(".");
  if (parts.length !== 4) {
    return { valid: false };
  }

  const [subscriberId, expMsStr, nonce, signature] = parts;

  if (
    !mongoose.Types.ObjectId.isValid(subscriberId) ||
    !/^\d+$/.test(expMsStr) ||
    !/^[a-f0-9]{64}$/i.test(nonce) ||
    !/^[a-f0-9]{64}$/i.test(signature)
  ) {
    return { valid: false };
  }

  const expMs = Number(expMsStr);
  if (!Number.isSafeInteger(expMs) || expMs <= Date.now()) {
    return { valid: false };
  }

  const payload = `${subscriberId}.${expMsStr}.${nonce}`;
  const expectedSig = signUnsubscribePayload(payload);

  const receivedBuf = Buffer.from(signature, "hex");
  const expectedBuf = Buffer.from(expectedSig, "hex");

  if (
    receivedBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(receivedBuf, expectedBuf)
  ) {
    return { valid: false };
  }

  return {
    valid: true,
    subscriberId,
    expMs,
    tokenHash: hashToken(rawToken.trim()),
  };
};

const maskEmail = (email) => {
  const [local = "", domain = ""] = String(email || "").split("@");
  if (!local || !domain) return "";
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}***@${domain}`;
};

const subscribeNewsletter = async (req, res) => {
  try {
    const rawEmail = req.body?.email;
    const source =
      typeof req.body?.source === "string" && req.body.source.trim()
        ? req.body.source.trim().slice(0, 40)
        : "homepage";

    if (typeof rawEmail !== "string" || !EMAIL_REGEX.test(rawEmail.trim())) {
      return res.status(400).json({
        message: "Please enter a valid email address.",
      });
    }

    const email = rawEmail.trim().toLowerCase();
    const existing = await NewsletterSubscriber.findOne({ email });

    if (existing) {
      if (existing.status === "subscribed") {
        return res.status(409).json({
          message: "This email is already subscribed to Nivaas updates.",
        });
      }

      existing.status = "subscribed";
      existing.subscribedAt = new Date();
      existing.unsubscribedAt = null;
      existing.source = source;
      issueUnsubscribeToken(existing);
      await existing.save();

      return res.status(200).json({
        message: "Welcome back! Your newsletter subscription is active again.",
        subscriber: {
          id: existing._id,
          email: existing.email,
          status: existing.status,
        },
      });
    }

    const subscriber = new NewsletterSubscriber({
      email,
      status: "subscribed",
      subscribedAt: new Date(),
      source,
    });
    issueUnsubscribeToken(subscriber);
    await subscriber.save();

    return res.status(201).json({
      message: "Subscribed! You will receive seasonal launches and appliance notes.",
      subscriber: {
        id: subscriber._id,
        email: subscriber.email,
        status: subscriber.status,
      },
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "This email is already subscribed to Nivaas updates.",
      });
    }

    console.error("Newsletter Subscribe Error:", error);
    return res.status(500).json({
      message: "Could not complete newsletter subscription.",
    });
  }
};

const verifyUnsubscribeToken = async (req, res) => {
  try {
    const rawToken = req.params?.token || req.query?.token;
    const parsed = verifySignedUnsubscribeToken(rawToken);

    if (!parsed.valid) {
      return res.status(400).json({
        valid: false,
        message: "This unsubscribe link is invalid or has expired.",
      });
    }

    const subscriber = await NewsletterSubscriber.findOne({
      _id: parsed.subscriberId,
      unsubscribeTokenHash: parsed.tokenHash,
      unsubscribeTokenExpiresAt: { $gt: new Date() },
      status: "subscribed",
    }).select("email");

    if (!subscriber) {
      return res.status(400).json({
        valid: false,
        message: "This unsubscribe link is invalid, expired, or has already been used.",
      });
    }

    return res.status(200).json({
      valid: true,
      maskedEmail: maskEmail(subscriber.email),
    });
  } catch (error) {
    console.error("Verify Unsubscribe Token Error:", error);
    return res.status(500).json({
      valid: false,
      message: "Could not verify unsubscribe link.",
    });
  }
};

const unsubscribeNewsletter = async (req, res) => {
  try {
    const rawToken =
      req.body?.token || req.params?.token || req.query?.token;
    const parsed = verifySignedUnsubscribeToken(rawToken);

    if (!parsed.valid) {
      return res.status(400).json({
        message: "A valid, unexpired unsubscribe token is required.",
      });
    }

    const filter = {
      _id: parsed.subscriberId,
      unsubscribeTokenHash: parsed.tokenHash,
      unsubscribeTokenExpiresAt: { $gt: new Date() },
      status: "subscribed",
    };

    // If an email is also supplied, ensure it matches the token owner to prevent cross-subscriber abuse.
    if (req.body?.email !== undefined) {
      if (typeof req.body.email !== "string" || !req.body.email.trim()) {
        return res.status(400).json({
          message: "Invalid email parameter.",
        });
      }
      filter.email = req.body.email.trim().toLowerCase();
    }

    const updated = await NewsletterSubscriber.findOneAndUpdate(
      filter,
      {
        $set: {
          status: "unsubscribed",
          unsubscribedAt: new Date(),
          unsubscribeTokenHash: null,
          unsubscribeTokenExpiresAt: null,
        },
      },
      { returnDocument: "after" }
    );

    if (!updated) {
      return res.status(400).json({
        message: "This unsubscribe link is invalid, expired, or has already been used.",
      });
    }

    return res.status(200).json({
      message: "You have been unsubscribed from Nivaas updates.",
    });
  } catch (error) {
    console.error("Newsletter Unsubscribe Error:", error);
    return res.status(500).json({
      message: "Could not process unsubscribe request.",
    });
  }
};

const getNewsletterSubscribers = async (req, res) => {
  try {
    const subscribers = await NewsletterSubscriber.find()
      .sort({ createdAt: -1 })
      .select("email status subscribedAt unsubscribedAt source createdAt")
      .lean();

    return res.status(200).json({
      totalSubscribers: subscribers.filter((s) => s.status === "subscribed").length,
      subscribers,
    });
  } catch (error) {
    console.error("Get Subscribers Error:", error);
    return res.status(500).json({
      message: "Failed to load newsletter subscribers.",
    });
  }
};

module.exports = {
  subscribeNewsletter,
  verifyUnsubscribeToken,
  unsubscribeNewsletter,
  getNewsletterSubscribers,
  issueUnsubscribeToken,
  buildUnsubscribeUrl,
};
