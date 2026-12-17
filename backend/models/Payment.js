const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    phoneNumber: { type: String, required: true },
    amount: { type: Number, required: true },
    accountReference: { type: String, default: 'SkillBridge' },
    transactionDesc: { type: String, default: 'SkillBridge Service Payment' },
    merchantRequestID: { type: String },
    checkoutRequestID: { type: String, index: true },
    mpesaReceiptNumber: { type: String },
    status: {
      type: String,
      enum: ['PENDING', 'COMPLETED', 'FAILED'],
      default: 'PENDING',
    },
    resultCode: { type: Number },
    resultDesc: { type: String },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Payment', paymentSchema);
