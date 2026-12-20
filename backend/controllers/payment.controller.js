// Employer pays the job posting fee with M-Pesa (Daraja STK Push).
//
//  POST /api/v1/mpesa/stk-push        start a payment
//  GET  /api/v1/mpesa/status/:id      check a payment (the frontend polls this)
//  GET  /api/v1/mpesa/fee             how much the posting fee is
import {
  getJobPostingFee,
  initiateStkPush,
  normalizeMsisdn,
  queryStkStatus
} from "../services/daraja.service.js";
import { settlePayment } from "../services/payment.service.js";
import Job from "../models/job.model.js";
import Payment from "../models/payment.model.js";
import { cleanString, isValidId } from "../utils/validate.js";

// If the callback has not arrived after this long, ask Safaricom directly.
const QUERY_AFTER_MS = 20 * 1000;
// A prompt stays valid on the phone for roughly a minute and a half.
const PROMPT_ACTIVE_MS = 90 * 1000;

export const getFee = (req, res) => {
  try {
    return res.status(200).json({ success: true, amount: getJobPostingFee(), currency: "KES" });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Posting fee is not configured" });
  }
};

export const initiatePayment = async (req, res) => {
  let payment;

  try {
    const { user } = req;
    const phoneNumber = cleanString(req.body?.phoneNumber);
    const jobId = cleanString(req.body?.jobId);

    if (!phoneNumber || !jobId) {
      return res.status(400).json({
        success: false,
        message: "Phone number and job ID are required"
      });
    }

    // Validate the phone number BEFORE creating anything in the database.
    const phone = normalizeMsisdn(phoneNumber);
    if (!phone) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid Safaricom M-Pesa number, e.g. 0712345678"
      });
    }

    if (!isValidId(jobId)) {
      return res.status(404).json({ success: false, message: "Job not found" });
    }

    const job = await Job.findById(jobId);

    if (!job) {
      return res.status(404).json({
        success: false,
        message: "Job not found"
      });
    }

    // The authenticated employer must own the job being paid for.
    if (String(job.employer) !== String(user._id)) {
      return res.status(403).json({
        success: false,
        message: "You can only pay for your own job"
      });
    }

    if (job.paymentStatus === "paid" || job.isPublished) {
      return res.status(409).json({
        success: false,
        message: "This job has already been paid for or published"
      });
    }

    // Do not stack prompts on the customer's phone.
    const recentPending = await Payment.findOne({
      jobId: job._id,
      status: "pending",
      createdAt: { $gt: new Date(Date.now() - PROMPT_ACTIVE_MS) }
    });
    if (recentPending) {
      return res.status(409).json({
        success: false,
        message: "A payment prompt was just sent. Please complete it on your phone or wait a minute and try again",
        paymentId: recentPending._id
      });
    }

    // The amount is decided here on the server, never by the browser.
    const amount = getJobPostingFee();

    payment = await Payment.create({
      jobId: job._id,
      employer: user._id,
      phoneNumber: phone,
      amount,
      status: "pending"
    });

    job.paymentStatus = "pending";
    await job.save();

    const result = await initiateStkPush({ phone, jobId: job._id });

    // Daraja's IDs are how the callback finds this payment again.
    payment.checkoutRequestId = result.CheckoutRequestID;
    payment.merchantRequestId = result.MerchantRequestID;
    await payment.save();

    return res.status(200).json({
      success: true,
      message: result.CustomerMessage || "STK Push request initiated",
      paymentId: payment._id,
      checkoutRequestId: payment.checkoutRequestId
    });

  } catch (error) {
    console.error("Payment initiation failed:", error.message);

    // Daraja never accepted the request: mark it failed and release the job.
    if (payment && !payment.checkoutRequestId) {
      await Payment.updateOne(
        { _id: payment._id, status: "pending" },
        { status: "failed", resultDescription: "STK Push initiation failed" }
      ).catch((e) => console.error("Could not update payment:", e.message));

      const stillPending = await Payment.exists({ jobId: payment.jobId, status: "pending" });
      await Job.updateOne(
        { _id: payment.jobId, paymentStatus: { $ne: "paid" } },
        { paymentStatus: stillPending ? "pending" : "unpaid" }
      ).catch((e) => console.error("Could not reset job status:", e.message));
    }

    return res.status(502).json({
      success: false,
      message: "Could not initiate M-Pesa payment. Please try again"
    });
  }
};

export const getPaymentStatus = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(404).json({ success: false, message: "Payment not found" });
    }

    // Employers can only look at their own payments.
    let payment = await Payment.findOne({ _id: req.params.id, employer: req.user._id });

    if (!payment) {
      return res.status(404).json({ success: false, message: "Payment not found" });
    }

    // Callback late (or lost)? Ask Safaricom directly and settle with the answer.
    const age = Date.now() - new Date(payment.createdAt).getTime();
    if (payment.status === "pending" && payment.checkoutRequestId && age > QUERY_AFTER_MS) {
      const outcome = await queryStkStatus(payment.checkoutRequestId).catch(() => null);
      if (outcome) {
        payment = await settlePayment(payment, outcome);
      }
    }

    const job = await Job.findById(payment.jobId).select("paymentStatus isPublished");

    return res.status(200).json({
      success: true,
      payment: {
        _id: payment._id,
        status: payment.status,
        amount: payment.amount,
        receipt: payment.mpesaReceiptNumber,
        message: payment.resultDescription
      },
      job: job ? { paymentStatus: job.paymentStatus, isPublished: job.isPublished } : null
    });
  } catch (error) {
    console.error("Payment status error:", error.message);
    return res.status(500).json({ success: false, message: "Something went wrong" });
  }
};
