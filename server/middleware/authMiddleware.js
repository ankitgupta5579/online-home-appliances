const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { TOKEN_COOKIE_NAME } = require("./csrfMiddleware");

const extractToken = (req) => {
    if (req.cookies && req.cookies[TOKEN_COOKIE_NAME]) {
        return req.cookies[TOKEN_COOKIE_NAME];
    }

    if (
        req.headers.authorization &&
        req.headers.authorization.startsWith("Bearer ")
    ) {
        return req.headers.authorization.split(" ")[1];
    }

    return null;
};

// Verify user authentication
const protect = async (req, res, next) => {
    try {
        const token = extractToken(req);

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

        // Find user from database (use lean object on real Mongoose queries)
        const userQuery = User.findById(decoded.id).select(
            "name email phone role isActive tokenVersion createdAt"
        );
        const user =
            userQuery && typeof userQuery.lean === "function"
                ? await userQuery.lean()
                : await userQuery;

        if (!user) {
            return res.status(401).json({
                message: "User no longer exists"
            });
        }

        // Invalidate tokens issued prior to a password reset
        if ((decoded.tokenVersion ?? 0) !== (user.tokenVersion ?? 0)) {
            return res.status(401).json({
                message: "Session invalidated. Please sign in again."
            });
        }

        // Block suspended accounts, including users with existing JWT tokens
        if (user.isActive === false) {
            return res.status(403).json({
                message: "Your account has been suspended. Please contact support."
            });
        }

        // Attach user to request
        req.user = user;

        next();

    } catch {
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

// Attach user if a valid token is present; otherwise continue anonymously
const optionalProtect = async (req, res, next) => {
    try {
        const token = extractToken(req);

        if (!token) {
            return next();
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const userQuery = User.findById(decoded.id).select(
            "name email phone role isActive tokenVersion createdAt"
        );
        const user =
            userQuery && typeof userQuery.lean === "function"
                ? await userQuery.lean()
                : await userQuery;

        if (
            user &&
            user.isActive !== false &&
            (decoded.tokenVersion ?? 0) === (user.tokenVersion ?? 0)
        ) {
            req.user = user;
        }
    } catch {
        // Ignore invalid/expired optional tokens on public routes
    }

    return next();
};

module.exports = {
    protect,
    optionalProtect,
    authorizeRoles
};
