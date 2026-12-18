import { initiateStkPush } from "../services/daraja.service.js";
import Job from "../models/job.model.js";
import Payment from "../models/payment.model.js";

export const initiatePayment = async (req, res) => {
  let payment;

  try {
    const { user } = req;
    const { phoneNumber, jobId } = req.body || {};

    if (!phoneNumber || !jobId) {
      return res.status(400).json({
        success: false,
        message: "Phone number and job ID are required"
      });
    }

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Please log in before making a payment"
      });
    }

    const job = await Job.findById(jobId);

    if (!job) {
      return res.status(404).json({ success: false, message: "Job not found" });
    }

    if (String(job.employer) !== String(user._id)) {
      return res.status(403).json({
        success: false,
        message: "You can only pay for your own job"
      });
    }

    if (job.paymentStatus === "paid" || job.isPublished) {
      return res.status(409).json({
        success: false,
        message: "This job has already been paid for and published"
      });
    }

    const existingPendingPayment = await Payment.findOne({
      jobId: job._id,
      status: "pending"
    });

    if (existingPendingPayment) {
      return res.status(409).json({
        success: false,
        message: "A payment request is already pending. Check the payment status before trying again.",
        paymentId: existingPendingPayment._id
      });
    }

    const amount = Number(process.env.JOB_POSTING_FEE);
    if (!Number.isInteger(amount) || amount < 1) {
      throw new Error("Invalid job posting fee configuration");
    }

    payment = await Payment.create({
      jobId: job._id,
      phoneNumber: String(phoneNumber),
      amount,
      status: "pending"
    });

    job.paymentStatus = "pending";
    await job.save();

    const result = await initiateStkPush({
      phoneNumber,
      jobId: job._id
    });

    payment.checkoutRequestId = result.CheckoutRequestID;
    payment.merchantRequestId = result.MerchantRequestID;
    await payment.save();

    return res.status(200).json({
      success: true,
      message: result.CustomerMessage || "M-Pesa prompt sent. Enter your M-Pesa PIN to complete payment.",
      paymentId: payment._id,
      checkoutRequestId: payment.checkoutRequestId,
      amount
    });
  } catch (error) {
    console.error("Payment initiation failed:", error.message);

    if (payment && !payment.checkoutRequestId) {
      payment.status = "failed";
      payment.resultDescription = error.message;
      await payment.save().catch((saveError) => {
        console.error("Could not update failed payment:", saveError.message);
      });

      await Job.findByIdAndUpdate(payment.jobId, {
        paymentStatus: "unpaid",
        isPublished: false
      }).catch((saveError) => {
        console.error("Could not reset job payment status:", saveError.message);
      });
    }

    return res.status(502).json({
      success: false,
      message: error.message || "Could not initiate M-Pesa payment"
    });
  }
};

export const getPaymentStatus = async (req, res) => {
  try {
    const { user } = req;
    const { jobId } = req.params;

    const job = await Job.findById(jobId).select("employer paymentStatus isPublished");
    if (!job) {
      return res.status(404).json({ success: false, message: "Job not found" });
    }

    if (String(job.employer) !== String(user._id)) {
      return res.status(403).json({ success: false, message: "You are not allowed to view this payment" });
    }

    const payment = await Payment.findOne({ jobId })
      .sort({ createdAt: -1 })
      .select("amount status mpesaReceiptNumber resultDescription createdAt");

    return res.status(200).json({
      success: true,
      jobPaymentStatus: job.paymentStatus,
      isPublished: job.isPublished,
      payment
    });
  } catch (error) {
    console.error("Payment status lookup failed:", error.message);
    return res.status(500).json({ success: false, message: "Could not retrieve payment status" });
  }
};
