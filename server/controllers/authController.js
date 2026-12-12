const crypto = require("crypto");
const User = require("../models/User");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { sendPasswordResetEmail } = require("../services/emailService");
const {
    setAuthCookies,
    ensureCsrfCookie,
    clearAuthCookies
} = require("../middleware/csrfMiddleware");

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RESET_TOKEN_TTL_MS = 15 * 60 * 1000;

const signAuthToken = (user) => {
    return jwt.sign(
        {
            id: user._id,
            role: user.role,
            tokenVersion: user.tokenVersion ?? 0
        },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRES_IN || "7d" }
    );
};

const hashResetToken = (rawToken) => {
    return crypto
        .createHash("sha256")
        .update(String(rawToken))
        .digest("hex");
};

const getPrimaryClientOrigin = () => {
    const raw = process.env.CLIENT_URL || "http://localhost:5173";
    return raw.split(",")[0].trim().replace(/\/+$/, "");
};

// Register a new user
const registerUser = async (req, res) => {
    try {
        const { name, email, password, phone } = req.body;

        // Check required fields and types
        if (
            typeof name !== "string" ||
            !name.trim() ||
            typeof email !== "string" ||
            !email.trim() ||
            typeof password !== "string" ||
            !password
        ) {
            return res.status(400).json({
                message: "Please provide all required fields"
            });
        }

        const normalizedName = name.trim();
        const normalizedEmail = email.toLowerCase().trim();

        if (normalizedName.length < 2) {
            return res.status(400).json({
                message: "Full name must be at least 2 characters"
            });
        }

        if (!EMAIL_REGEX.test(normalizedEmail)) {
            return res.status(400).json({
                message: "Please provide a valid email address"
            });
        }

        if (password.length < 8 || password.length > 128) {
            return res.status(400).json({
                message: "Password must be between 8 and 128 characters"
            });
        }

        let normalizedPhone = "";
        if (phone !== undefined && phone !== null && String(phone).trim() !== "") {
            normalizedPhone = String(phone).trim();
            if (!/^[6-9]\d{9}$/.test(normalizedPhone)) {
                return res.status(400).json({
                    message: "Enter a valid 10-digit Indian mobile number"
                });
            }
        }

        // Check whether user already exists
        const existingUser = await User.findOne({
            email: normalizedEmail
        });

        if (existingUser) {
            return res.status(409).json({
                message: "User already exists"
            });
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(password, 12);

        // Create user (role is always customer; never accept role from request)
        const user = await User.create({
            name: normalizedName,
            email: normalizedEmail,
            password: hashedPassword,
            phone: normalizedPhone,
            role: "customer"
        });

        // Generate JWT and set HTTP-only auth + CSRF cookies
        const token = signAuthToken(user);
        const csrfToken = setAuthCookies(res, token);

        return res.status(201).json({
            message: "Registration successful",
            csrfToken,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                phone: user.phone || "",
                role: user.role
            }
        });

    } catch (error) {
        console.error("Registration Error:", error);

        if (error.code === 11000) {
            return res.status(409).json({
                message: "Email is already registered"
            });
        }

        return res.status(500).json({
            message: "Server error during registration"
        });
    }
};

// Login an existing user
const loginUser = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (
            typeof email !== "string" ||
            !email.trim() ||
            typeof password !== "string" ||
            !password
        ) {
            return res.status(400).json({
                message: "Email and password are required"
            });
        }

        const user = await User.findOne({
            email: email.toLowerCase().trim()
        });

        if (!user) {
            return res.status(401).json({
                message: "Invalid email or password"
            });
        }

        const isPasswordCorrect = await bcrypt.compare(
            password,
            user.password
        );

        if (!isPasswordCorrect) {
            return res.status(401).json({
                message: "Invalid email or password"
            });
        }

        if (user.isActive === false) {
            return res.status(403).json({
                message: "Your account has been suspended. Please contact support."
            });
        }

        const token = signAuthToken(user);
        const csrfToken = setAuthCookies(res, token);

        return res.status(200).json({
            message: "Login successful",
            csrfToken,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                phone: user.phone || "",
                role: user.role
            }
        });

    } catch (error) {
        console.error("Login Error:", error);

        return res.status(500).json({
            message: "Server error during login"
        });
    }
};

// Logout user by clearing HTTP-only auth and CSRF cookies
const logoutUser = async (req, res) => {
    clearAuthCookies(res);
    return res.status(200).json({
        message: "Signed out successfully"
    });
};

// Issue or return CSRF token for browser clients
const getCsrfToken = async (req, res) => {
    const csrfToken = ensureCsrfCookie(req, res);
    return res.status(200).json({ csrfToken });
};

// Request password reset (prevents user enumeration; never returns raw token)
const forgotPassword = async (req, res) => {
    try {
        const { email } = req.body || {};

        if (typeof email !== "string" || !EMAIL_REGEX.test(email.trim())) {
            return res.status(400).json({
                message: "Please provide a valid email address"
            });
        }

        const normalizedEmail = email.toLowerCase().trim();
        const user = await User.findOne({
            email: normalizedEmail,
            isActive: { $ne: false }
        });

        if (user) {
            const rawToken = crypto.randomBytes(32).toString("hex");
            const hashedToken = hashResetToken(rawToken);

            user.resetPasswordToken = hashedToken;
            user.resetPasswordExpires = new Date(Date.now() + RESET_TOKEN_TTL_MS);
            await user.save();

            const resetUrl = `${getPrimaryClientOrigin()}/reset-password?token=${encodeURIComponent(
                rawToken
            )}`;

            try {
                const mailResult = await sendPasswordResetEmail({
                    to: user.email,
                    name: user.name,
                    resetUrl
                });

                if (!mailResult.configured) {
                    console.warn(
                        "Password reset email skipped: SMTP environment variables are not configured."
                    );
                }
            } catch (mailError) {
                console.error("Password reset email delivery failed:", mailError.message);
            }
        }

        return res.status(200).json({
            message:
                "If an account exists for that email address, password reset instructions have been sent."
        });
    } catch (error) {
        console.error("Forgot Password Error:", error);
        return res.status(500).json({
            message: "Unable to process password reset request"
        });
    }
};

// Validate password reset token without consuming it
const validateResetToken = async (req, res) => {
    try {
        const rawToken = req.params.token || req.query.token;

        if (typeof rawToken !== "string" || rawToken.trim().length < 20) {
            return res.status(400).json({
                valid: false,
                message: "Password reset link is invalid or has expired."
            });
        }

        const hashedToken = hashResetToken(rawToken.trim());

        const user = await User.findOne({
            resetPasswordToken: hashedToken,
            resetPasswordExpires: { $gt: new Date() },
            isActive: { $ne: false }
        }).select("_id");

        if (!user) {
            return res.status(400).json({
                valid: false,
                message: "Password reset link is invalid or has expired."
            });
        }

        return res.status(200).json({
            valid: true,
            message: "Reset token is valid."
        });
    } catch (error) {
        console.error("Validate Reset Token Error:", error);
        return res.status(500).json({
            valid: false,
            message: "Could not validate reset link."
        });
    }
};

// Consume reset token, update password, and invalidate existing sessions
const resetPassword = async (req, res) => {
    try {
        const rawToken = req.body?.token || req.params?.token;
        const password = req.body?.password;

        if (typeof rawToken !== "string" || rawToken.trim().length < 20) {
            return res.status(400).json({
                message: "Password reset link is invalid or has expired."
            });
        }

        if (
            typeof password !== "string" ||
            password.length < 8 ||
            password.length > 128
        ) {
            return res.status(400).json({
                message: "Password must be between 8 and 128 characters."
            });
        }

        const hashedToken = hashResetToken(rawToken.trim());
        const hashedPassword = await bcrypt.hash(password, 12);

        // Atomic find-and-consume prevents single-use token replay under concurrency.
        const updatedUser = await User.findOneAndUpdate(
            {
                resetPasswordToken: hashedToken,
                resetPasswordExpires: { $gt: new Date() },
                isActive: { $ne: false }
            },
            {
                $set: {
                    password: hashedPassword,
                    resetPasswordToken: null,
                    resetPasswordExpires: null,
                    passwordChangedAt: new Date()
                },
                $inc: {
                    tokenVersion: 1
                }
            },
            { new: true }
        );

        if (!updatedUser) {
            return res.status(400).json({
                message: "Password reset link is invalid or has expired."
            });
        }

        clearAuthCookies(res);

        return res.status(200).json({
            message: "Your password has been reset. Please sign in with your new password."
        });
    } catch (error) {
        console.error("Reset Password Error:", error);
        return res.status(500).json({
            message: "Could not reset password. Please try again."
        });
    }
};

module.exports = {
    registerUser,
    loginUser,
    logoutUser,
    getCsrfToken,
    forgotPassword,
    validateResetToken,
    resetPassword
};
