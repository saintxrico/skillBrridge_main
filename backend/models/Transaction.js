const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    phoneNumber: { type: String, required: true },
    amount: { type: Number, required: true, min: 1 },
    accountReference: { type: String, default: 'SkillBridge' },
    merchantRequestID: { type: String },
    checkoutRequestID: { type: String, required: true, unique: true, index: true },
    status: {
      type: String,
      enum: ['PENDING', 'SUCCESS', 'FAILED'],
      default: 'PENDING',
    },
    resultCode: { type: Number },
    resultDesc: { type: String },
    mpesaReceiptNumber: { type: String },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Transaction', transactionSchema);
