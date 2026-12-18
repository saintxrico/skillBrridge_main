import express from "express";
import {
  getPaymentStatus,
  initiatePayment
} from "../controllers/payment.controller.js";
import { handlePaymentCallback } from "../controllers/callback.controller.js";
import { authMiddleware } from "../middleware/auth.middleware.js";

const router = express.Router();

router.post(
  "/stk-push",
  authMiddleware.verifyToken,
  authMiddleware.authorizeRole("employer"),
  initiatePayment
);

// Daraja calls this public HTTPS endpoint after the customer accepts or cancels the STK prompt.
router.post("/callback", handlePaymentCallback);

router.get(
  "/status/:jobId",
  authMiddleware.verifyToken,
  authMiddleware.authorizeRole("employer"),
  getPaymentStatus
);

export default router;
