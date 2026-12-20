import express from "express";
import { darajaAuth } from "../controllers/daraja.controller.js";
import { authMiddleware } from "../middleware/auth.middleware.js";

const router = express.Router();

// Admin-only health check for the Daraja credentials.
router.get("/test-auth",
    authMiddleware.verifyToken,
    authMiddleware.authorizeRole("admin"),
    darajaAuth);

export default router;
