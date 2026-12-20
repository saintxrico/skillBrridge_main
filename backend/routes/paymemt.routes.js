import express from "express";
import { getFee, getPaymentStatus, initiatePayment } from "../controllers/payment.controller.js";
import { authMiddleware } from "../middleware/auth.middleware.js";
import { handlePaymentCallback } from "../controllers/callback.controller.js";

const router = express.Router();

const employerOnly = [
    authMiddleware.verifyToken,
    authMiddleware.authorizeRole("employer")
];

router.get("/fee", ...employerOnly, getFee);

router.post("/stk-push", ...employerOnly, initiatePayment);

router.get("/status/:id", ...employerOnly, getPaymentStatus);

//callback (called by Safaricom, protected by the secret token in its URL)
router.post("/callback", handlePaymentCallback);

export default router;
