import jwt from "jsonwebtoken";
import User from "../models/user.model.js";
import { AUTH_COOKIE } from "../utils/cookie.js";

// Reads the cookie, verifies the JWT and loads the user from the database.
// Returns the user, or null when there is no valid session.
const resolveUser = async (req) => {
    const token = req.cookies?.[AUTH_COOKIE];
    if (!token) return null;

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    return User.findById(decoded.userId);
};

export const authMiddleware = {
    // Blocks the request unless the caller is logged in.
    verifyToken: async (req, res, next) => {
        try {
            const user = await resolveUser(req);

            if (!user) {
                return res.status(401).json({
                    success: false,
                    message: "You have to be logged in first"
                });
            }

            // make user details available to the controllers
            req.user = user;
            next();
        }
        catch (error) {
            // Bad / expired token => the caller is simply not authenticated.
            if (error.name === "JsonWebTokenError" || error.name === "TokenExpiredError" || error.name === "NotBeforeError") {
                return res.status(401).json({
                    success: false,
                    message: "Your session has expired. Please log in again"
                });
            }
            console.error("verifyToken error:", error.message);
            return res.status(500).json({
                success: false,
                message: "Something went wrong"
            });
        }
    },

    // Attaches req.user when a valid session exists, but never blocks.
    optionalAuth: async (req, _res, next) => {
        try {
            req.user = (await resolveUser(req)) || undefined;
        } catch {
            req.user = undefined;
        }
        next();
    },

    // Role check. Always used AFTER verifyToken. Accepts one or several roles.
    authorizeRole: (...roles) => {
        const allowed = roles.flat();
        return (req, res, next) => {
            if (!req.user || !allowed.includes(req.user.role)) {
                return res.status(403).json({
                    success: false,
                    message: "Unauthorised Permission"
                });
            }
            next();
        };
    }
};
