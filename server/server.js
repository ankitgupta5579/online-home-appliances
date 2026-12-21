require("dotenv").config(); 

const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const mongoose = require("mongoose");
const multer = require("multer");
const zlib = require("zlib");
const connectDB = require("./config/db");
const { verifyCsrf } = require("./middleware/csrfMiddleware");
const {
    startOrderCleanupScheduler,
    maybeRunOrderCleanup,
} = require("./services/orderCleanupService");

// Import routes only after loading environment variables
const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const productRoutes = require("./routes/productRoutes");
const categoryRoutes = require("./routes/categoryRoutes");
const uploadRoutes = require("./routes/uploadRoutes");
const cartRoutes = require("./routes/cartRoutes");
const wishlistRoutes = require("./routes/wishlistRoutes");
const addressRoutes = require("./routes/addressRoutes");
const orderRoutes = require("./routes/orderRoutes");
const paymentRoutes = require("./routes/paymentRoutes");
const webhookRoutes = require("./routes/webhookRoutes");
const reviewRoutes = require("./routes/reviewRoutes");
const couponRoutes = require("./routes/couponRoutes");
const newsletterRoutes = require("./routes/newsletterRoutes");
const aiRoutes = require("./routes/aiRoutes");
const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);

// Basic HTTP security headers
app.use((req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    next();
});

// CORS configuration
const allowedOrigins = (process.env.CLIENT_URL || "")
    .split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean);

app.use(
    cors({
        origin: (origin, callback) => {
            if (!origin) return callback(null, true);
            const normalizedOrigin = origin.trim().replace(/\/+$/, "");
            if (allowedOrigins.includes(normalizedOrigin)) return callback(null, true);
            if (
                process.env.NODE_ENV !== "production" &&
                /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(normalizedOrigin)
            ) {
                return callback(null, true);
            }
            return callback(new Error("Not allowed by CORS"));
        },
        credentials: true
    })
);

let dbReadyPromise = null;

// Lazily ensure MongoDB is connected on cold starts (both Render boot & Vercel serverless).
const ensureDatabaseReady = async (req, res, next) => {
    if (mongoose.connection.readyState === 1) {
        return next();
    }

    if (!process.env.MONGO_URI || !process.env.JWT_SECRET) {
        return res.status(500).json({
            message: "Server configuration incomplete."
        });
    }

    try {
        if (!dbReadyPromise) {
            dbReadyPromise = connectWithRetry().catch((error) => {
                dbReadyPromise = null;
                throw error;
            });
        }

        await dbReadyPromise;
        return next();
    } catch (error) {
        console.error("Database connection unavailable:", error.message);
        return res.status(503).json({
            message: "Database connection unavailable. Please try again shortly."
        });
    }
};

// Webhook route MUST come before express.json() so raw payload signature stays intact
app.use("/api/webhooks", ensureDatabaseReady, webhookRoutes);

// Parse cookies & JSON for other API routes with safe size limit
app.use(cookieParser());
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));

// Lightweight gzip compression for JSON API responses >= 1 KB
app.use((req, res, next) => {
    const acceptEncoding = String(req.headers["accept-encoding"] || "");
    if (!/\bgzip\b/i.test(acceptEncoding)) {
        return next();
    }

    const originalJson = res.json.bind(res);
    res.json = (body) => {
        if (res.headersSent || res.getHeader("Content-Encoding")) {
            return originalJson(body);
        }

        const serialized = JSON.stringify(body);
        if (typeof serialized !== "string" || serialized.length < 1024) {
            return originalJson(body);
        }

        return zlib.gzip(Buffer.from(serialized), (err, compressed) => {
            if (res.headersSent) {
                return;
            }
            if (err) {
                return originalJson(body);
            }
            res.setHeader("Content-Encoding", "gzip");
            res.setHeader("Vary", "Accept-Encoding");
            res.setHeader("Content-Type", "application/json; charset=utf-8");
            return res.send(compressed);
        });
    };

    return next();
});

// Health check endpoint (zero-DB fast probe for uptime monitors / cold-start checks)
app.get("/api/health", (req, res) => {
    return res.status(200).json({
        ok: true,
        dbReady: mongoose.connection.readyState === 1,
        runtime: process.env.VERCEL ? "vercel" : "node",
        uptime: Math.round(process.uptime())
    });
});

// Ensure database is ready for remaining /api routes (and run throttled serverless cleanup)
app.use("/api", ensureDatabaseReady);

// Double-submit CSRF protection for cookie-authenticated API mutations
app.use("/api", verifyCsrf);

// API Routes
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/products", productRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/uploads", uploadRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/wishlist", wishlistRoutes);
app.use("/api/addresses", addressRoutes);
app.use("/api/orders", (req, res, next) => {
    if (process.env.VERCEL) {
        maybeRunOrderCleanup();
    }
    return next();
}, orderRoutes);
app.use("/api/payments", (req, res, next) => {
    if (process.env.VERCEL) {
        maybeRunOrderCleanup();
    }
    return next();
}, paymentRoutes);
app.use("/api/reviews", reviewRoutes);
app.use("/api/coupons", couponRoutes);
app.use("/api/newsletter", newsletterRoutes);
app.use("/api/ai", aiRoutes);

// Test route
app.get("/", (req, res) => {
    res.send("Online Home Appliances API is Running!");
});

// 404 handler for unknown API routes
app.use("/api", (req, res) => {
    return res.status(404).json({
        message: "API endpoint not found"
    });
});

// Centralized error handler (Multer, JSON syntax, CORS, unexpected errors)
app.use((err, req, res, next) => {
    if (res.headersSent) {
        return next(err);
    }

    if (err instanceof multer.MulterError) {
        const message =
            err.code === "LIMIT_FILE_SIZE"
                ? "Each image must be 5 MB or smaller"
                : err.code === "LIMIT_UNEXPECTED_FILE"
                    ? "Too many files uploaded in a single batch"
                    : err.message;
        return res.status(400).json({ message });
    }

    if (err.type === "entity.parse.failed") {
        return res.status(400).json({
            message: "Invalid JSON request body"
        });
    }

    if (err.message === "Only JPG, PNG and WEBP images are allowed") {
        return res.status(400).json({ message: err.message });
    }

    if (err.message === "Not allowed by CORS") {
        return res.status(403).json({ message: "Origin not allowed by CORS" });
    }

    console.error("Unhandled Server Error:", err);
    return res.status(err.statusCode || 500).json({
        message: err.statusCode ? err.message : "Internal server error"
    });
});

// Start server after database connection (retrying transient cold-start Atlas timeouts)
const connectWithRetry = async (maxAttempts = 3, delayMs = 2000) => {
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
        try {
            await connectDB();
            return;
        } catch (error) {
            if (attempt >= maxAttempts) {
                throw error;
            }
            console.warn(
                `MongoDB connection attempt ${attempt} failed (${error.message}); retrying in ${delayMs}ms...`
            );
            await new Promise((resolve) => setTimeout(resolve, delayMs));
        }
    }
};

const startServer = async () => {
    try {
        if (!process.env.MONGO_URI || !process.env.JWT_SECRET) {
            throw new Error("Missing required environment variables (MONGO_URI or JWT_SECRET)");
        }

        const PORT = process.env.PORT || 5000;

        // Bind HTTP port immediately so Render health checks respond without blocking on Atlas
        app.listen(PORT, "0.0.0.0", () => {
            console.log(`Server running on port ${PORT}`);
        });

        dbReadyPromise = connectWithRetry()
            .then(() => {
                startOrderCleanupScheduler();
            })
            .catch((error) => {
                dbReadyPromise = null;
                console.error("Application startup database error:", error.message);
                process.exit(1);
            });

    } catch (error) {
        console.error("Application startup failed:", error.message);
        process.exit(1);
    }
};

// Only start HTTP listener when executed directly (not when imported by Vercel Serverless or tests)
if (require.main === module && !process.env.VERCEL) {
    startServer();
}

module.exports = app;
