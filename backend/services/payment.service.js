// Single place that decides what a payment result means.
// Used by BOTH the Daraja callback and the status check, so they can never disagree.
import Payment from "../models/payment.model.js";
import Job from "../models/job.model.js";

/**
 * Applies a final result to a payment that is still "pending".
 *
 * @param {object} payment      the Payment document
 * @param {object} result
 * @param {number} result.resultCode   0 = paid, anything else = not paid
 * @param {string} result.resultDesc   message from Safaricom
 * @param {number} [result.paidAmount] amount reported by the callback (verified when present)
 * @param {string} [result.receipt]    M-Pesa receipt number (e.g. SGL12345AB)
 * @returns the updated payment (or the existing one if it had already been settled)
 */
export async function settlePayment(payment, { resultCode, resultDesc, paidAmount, receipt }) {
  // Only a payment that is still pending can change. The status filter makes the
  // update atomic, so a duplicate callback can never process the same payment twice.
  const claim = (update) =>
    Payment.findOneAndUpdate(
      { _id: payment._id, status: "pending" },
      { $set: update },
      { returnDocument: "after" }
    );

  if (Number(resultCode) === 0) {
    // If Daraja told us the amount, it must match what we asked for.
    if (paidAmount !== undefined && Number(paidAmount) !== payment.amount) {
      const mismatched = await claim({
        status: "failed",
        resultDescription: "Payment amount did not match expected amount"
      });
      if (mismatched) await releaseJob(payment.jobId);
      return mismatched || (await Payment.findById(payment._id));
    }

    const paid = await claim({
      status: "success",
      resultDescription: resultDesc || "Payment successful",
      mpesaReceiptNumber: receipt || null
    });

    if (paid) {
      // Money received -> the job goes live.
      await Job.findByIdAndUpdate(
        payment.jobId,
        { paymentStatus: "paid", isPublished: true },
        { runValidators: true }
      );
    }
    return paid || (await Payment.findById(payment._id));
  }

  const failed = await claim({
    status: "failed",
    resultDescription: resultDesc || "Payment was not completed"
  });
  if (failed) await releaseJob(payment.jobId);
  return failed || (await Payment.findById(payment._id));
}

// A failed attempt sends the job back to "unpaid" (unless it has been paid some other way).
async function releaseJob(jobId) {
  const alreadyPaid = await Payment.exists({ jobId, status: "success" });
  if (alreadyPaid) return;

  const stillPending = await Payment.exists({ jobId, status: "pending" });

  await Job.updateOne(
    { _id: jobId, paymentStatus: { $ne: "paid" } },
    { paymentStatus: stillPending ? "pending" : "unpaid", isPublished: false }
  );
}
