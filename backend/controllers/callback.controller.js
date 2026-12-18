import Payment from "../models/payment.model.js";
import Job from "../models/job.model.js";

export const handlePaymentCallback = async (req, res) => {
  try {
    const callback = req.body?.Body?.stkCallback;

    if (!callback?.CheckoutRequestID) {
      return res.status(400).json({
        ResultCode: 1,
        ResultDesc: "Invalid M-Pesa callback payload"
      });
    }

    const {
      CheckoutRequestID,
      ResultCode,
      ResultDesc,
      CallbackMetadata
    } = callback;

    const payment = await Payment.findOne({ checkoutRequestId: CheckoutRequestID });

    if (!payment) {
      console.warn("No payment found for Daraja checkout:", CheckoutRequestID);
      return res.status(200).json({ ResultCode: 0, ResultDesc: "Callback acknowledged" });
    }

    if (payment.status === "success" || payment.status === "failed") {
      return res.status(200).json({ ResultCode: 0, ResultDesc: "Callback already processed" });
    }

    payment.resultDescription = ResultDesc || "";

    if (Number(ResultCode) === 0) {
      const items = CallbackMetadata?.Item || [];
      const getValue = (name) => items.find((item) => item.Name === name)?.Value;
      const paidAmount = Number(getValue("Amount"));
      const receiptNumber = getValue("MpesaReceiptNumber");

      if (paidAmount !== Number(payment.amount) || !receiptNumber) {
        payment.status = "failed";
        payment.resultDescription = "Payment amount or M-Pesa receipt could not be verified";
        await payment.save();

        await Job.findByIdAndUpdate(payment.jobId, {
          paymentStatus: "unpaid",
          isPublished: false
        });

        return res.status(200).json({ ResultCode: 0, ResultDesc: "Payment verification failed; callback acknowledged" });
      }

      payment.status = "success";
      payment.mpesaReceiptNumber = String(receiptNumber);
      await payment.save();

      await Job.findByIdAndUpdate(payment.jobId, {
        paymentStatus: "paid",
        isPublished: true
      }, { runValidators: true });
    } else {
      payment.status = "failed";
      await payment.save();

      await Job.findByIdAndUpdate(payment.jobId, {
        paymentStatus: "unpaid",
        isPublished: false
      });
    }

    return res.status(200).json({ ResultCode: 0, ResultDesc: "Callback processed successfully" });
  } catch (error) {
    console.error("M-Pesa callback processing error:", error.message);
    return res.status(500).json({ ResultCode: 1, ResultDesc: "Callback processing failed" });
  }
};
