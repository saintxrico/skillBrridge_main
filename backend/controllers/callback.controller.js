// Daraja calls this URL (server to server) when the customer accepts, rejects or
// ignores the M-Pesa prompt.
//
//  * The callback URL contains a secret token, so random callers cannot fake a payment.
//  * The payment is found with Daraja's CheckoutRequestID.
//  * On success the amount is checked, the receipt number saved and the job published.
//  * Duplicate callbacks are harmless (see settlePayment).
import crypto from "crypto";
import Payment from "../models/payment.model.js";
import { settlePayment } from "../services/payment.service.js";

const tokenMatches = (provided) => {
  const expected = process.env.DARAJA_CALLBACK_SECRET;
  if (!expected) return true; // secret not configured (warned about at startup)

  const a = Buffer.from(String(provided ?? ""));
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

// What Daraja expects back.
const ack = (res) =>
  res.status(200).json({ ResultCode: 0, ResultDesc: "Accepted" });

export const handlePaymentCallback = async (req, res) => {
  try {
    if (!tokenMatches(req.query?.token)) {
      console.warn("M-Pesa callback rejected: bad token");
      return res.status(403).json({ success: false, message: "Forbidden" });
    }

    // Extract the STK Push callback details from Daraja's request body.
    const callback = req.body?.Body?.stkCallback;

    if (!callback) {
      return res.status(400).json({
        success: false,
        message: "Invalid M-Pesa callback payload"
      });
    }

    const { CheckoutRequestID, ResultCode, ResultDesc, CallbackMetadata } = callback;

    const payment = await Payment.findOne({ checkoutRequestId: CheckoutRequestID });

    if (!payment) {
      console.error("No payment found for checkout:", CheckoutRequestID);
      // Acknowledge so Daraja does not retry an unknown callback forever.
      return ack(res);
    }

    // Pull the amount and receipt out of the metadata (only present on success).
    const items = CallbackMetadata?.Item || [];
    const valueOf = (name) => items.find((item) => item.Name === name)?.Value;

    const amountValue = valueOf("Amount");

    await settlePayment(payment, {
      resultCode: ResultCode,
      resultDesc: ResultDesc,
      paidAmount: amountValue !== undefined ? Number(amountValue) : undefined,
      receipt: valueOf("MpesaReceiptNumber")
    });

    return ack(res);
  } catch (error) {
    console.error("M-Pesa callback processing error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Could not process payment callback"
    });
  }
};
