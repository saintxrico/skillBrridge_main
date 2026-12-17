const express = require('express');
const axios = require('axios');
const Transaction = require('../models/Transaction');
const { protect } = require('../middleware/auth');

const router = express.Router();

let cachedToken = null;
let tokenExpiry = 0;

function getBaseUrl() {
  return process.env.DARAJA_ENV === 'production'
    ? 'https://api.safaricom.co.ke'
    : 'https://sandbox.safaricom.co.ke';
}

function normalizePhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.startsWith('254') && digits.length === 12) return digits;
  if (digits.startsWith('0') && digits.length === 10) return '254' + digits.slice(1);
  if ((digits.startsWith('7') || digits.startsWith('1')) && digits.length === 9) {
    return '254' + digits;
  }
  return null;
}

function getTimestamp() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return (
    now.getFullYear() +
    pad(now.getMonth() + 1) +
    pad(now.getDate()) +
    pad(now.getHours()) +
    pad(now.getMinutes()) +
    pad(now.getSeconds())
  );
}

async function getAccessToken() {
  if (cachedToken && Date.now() < tokenExpiry) {
    return cachedToken;
  }
  const auth = Buffer.from(
    `${process.env.DARAJA_CONSUMER_KEY}:${process.env.DARAJA_CONSUMER_SECRET}`
  ).toString('base64');

  const { data } = await axios.get(
    `${getBaseUrl()}/oauth/v1/generate?grant_type=client_credentials`,
    { headers: { Authorization: `Basic ${auth}` } }
  );

  cachedToken = data.access_token;
  // Daraja tokens last 3599s; refresh 60s early
  tokenExpiry = Date.now() + (Number(data.expires_in || 3599) - 60) * 1000;
  return cachedToken;
}

// Initiate M-Pesa STK Push
router.post('/stkpush', protect, async (req, res) => {
  try {
    const phone = normalizePhone(req.body.phoneNumber);
    const amount = Math.round(Number(req.body.amount));
    const accountReference = req.body.accountReference || 'SkillBridge';

    if (!phone) {
      return res.status(400).json({ message: 'Provide a valid Kenyan phone number (e.g. 0712345678 or 254712345678).' });
    }
    if (!amount || amount < 1) {
      return res.status(400).json({ message: 'Amount must be a positive integer (KES).' });
    }

    const token = await getAccessToken();
    const shortCode = process.env.DARAJA_SHORTCODE;
    const passkey = process.env.DARAJA_PASSKEY;
    const timestamp = getTimestamp();
    const password = Buffer.from(`${shortCode}${passkey}${timestamp}`).toString('base64');

    const payload = {
      BusinessShortCode: shortCode,
      Password: password,
      Timestamp: timestamp,
      TransactionType: 'CustomerPayBillOnline',
      Amount: amount,
      PartyA: phone,
      PartyB: shortCode,
      PhoneNumber: phone,
      CallBackURL: process.env.DARAJA_CALLBACK_URL,
      AccountReference: accountReference,
      TransactionDesc: 'SkillBridge Portfolio Payment',
    };

    const { data } = await axios.post(
      `${getBaseUrl()}/mpesa/stkpush/v1/processrequest`,
      payload,
      { headers: { Authorization: `Bearer ${token}` } }
    );

    const tx = await Transaction.create({
      user: req.user._id,
      phoneNumber: phone,
      amount,
      accountReference,
      merchantRequestID: data.MerchantRequestID,
      checkoutRequestID: data.CheckoutRequestID,
      status: 'PENDING',
    });

    res.status(200).json({
      message: 'STK Push sent. Check your phone to enter your M-Pesa PIN.',
      checkoutRequestID: tx.checkoutRequestID,
      daraja: data,
    });
  } catch (err) {
    console.error('STK Push error:', err.response?.data || err.message);
    res.status(502).json({
      message: 'Failed to initiate M-Pesa STK Push',
      details: err.response?.data || err.message,
    });
  }
});

// Safaricom Callback Webhook (must always return HTTP 200 with ResultCode: 0)
router.post('/callback', async (req, res) => {
  try {
    const callback = req.body?.Body?.stkCallback;
    if (callback?.CheckoutRequestID) {
      const tx = await Transaction.findOne({ checkoutRequestID: callback.CheckoutRequestID });
      if (tx) {
        tx.resultCode = callback.ResultCode;
        tx.resultDesc = callback.ResultDesc;
        if (Number(callback.ResultCode) === 0) {
          tx.status = 'SUCCESS';
          const items = callback.CallbackMetadata?.Item || [];
          const receipt = items.find((i) => i.Name === 'MpesaReceiptNumber');
          if (receipt?.Value) tx.mpesaReceiptNumber = String(receipt.Value);
        } else {
          tx.status = 'FAILED';
        }
        await tx.save();
      }
    }
  } catch (err) {
    console.error('Daraja callback processing error:', err.message);
  }
  // Always acknowledge Safaricom to stop retries
  res.status(200).json({ ResultCode: 0, ResultDesc: 'Accepted' });
});

// Check transaction status
router.get('/status/:checkoutRequestID', protect, async (req, res) => {
  const tx = await Transaction.findOne({
    checkoutRequestID: req.params.checkoutRequestID,
    user: req.user._id,
  });
  if (!tx) return res.status(404).json({ message: 'Transaction not found.' });
  res.json(tx);
});

module.exports = router;
