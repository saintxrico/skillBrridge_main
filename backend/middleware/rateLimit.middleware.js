import rateLimit from "express-rate-limit";

const build = (max, message) =>
    rateLimit({
        windowMs: 15 * 60 * 1000,
        max,
        standardHeaders: true,
        legacyHeaders: false,
        message: { success: false, message }
    });

// Slows down password guessing.
export const loginLimiter = build(30, "Too many login attempts. Please try again in a few minutes");

// Stops the public contact form from being used to flood the database.
export const contactLimiter = build(10, "Too many messages sent. Please try again later");
