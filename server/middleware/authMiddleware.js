const jwt = require("jsonwebtoken");
const User = require("../models/User");

// Verify user authentication
const protect = async (req, res, next) => {
    try {
        let token;
        // Check authorization header
        if (
            req.headers.authorization &&
            req.headers.authorization.startsWith("Bearer ")
        ) {
            token = req.headers.authorization.split(" ")[1];
        }

        if (!token) {
            return res.status(401).json({
                message: "Not authorized. No token provided."
            });
        }

        // Verify JWT token
        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        // Find user from database
        const user = await User.findById(decoded.id).select("-password");

        // Block suspended customers, including users with existing JWT tokens
            if (user.role === "customer" && !user.isActive) {
                return res.status(403).json({
                    message: "Your account has been suspended. Please contact support."
                });
            }

        if (!user) {
            return res.status(401).json({
                message: "User no longer exists"
            });
        }

        // Attach user to request
        req.user = user;

        next();

    } catch (error) {
        return res.status(401).json({
            message: "Not authorized. Invalid or expired token."
        });
    }
};

// Check user role permissions 
const authorizeRoles = (...allowedRoles) => {
    return (req, res, next) => {

        if (!req.user || !allowedRoles.includes(req.user.role)) {
            return res.status(403).json({
                message: "Access denied. You do not have permission."
            });
        }

        next();
    };
};

module.exports = {
    protect,
    authorizeRoles
};
