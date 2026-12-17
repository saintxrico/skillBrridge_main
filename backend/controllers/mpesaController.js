const axios = require('axios');
const Payment = require('../models/Payment');

const getBaseUrl = () =>
  process.env.MPESA_ENV === 'production'
    ? 'https://api.safaricom.co.ke'
    : 'https://sandbox.safaricom.co.ke';

const getTimestamp = () => {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return (
    now.getFullYear().toString() +
    pad(now.getMonth() + 1) +
    pad(now.getDate()) +
    pad(now.getHours()) +
    pad(now.getMinutes()) +
    pad(now.getSeconds())
  );
};

const formatPhoneNumber = (phone) => {
  const cleaned = String(phone).replace(/\D/g, '');
  if (cleaned.startsWith('254')) return cleaned;
  if (cleaned.startsWith('0')) return `254${cleaned.slice(1)}`;
  if (cleaned.startsWith('7') || cleaned.startsWith('1')) return `254${cleaned}`;
  return cleaned;
};

const getAccessToken = async () => {
  const auth = Buffer.from(
    `${process.env.MPESA_CONSUMER_KEY}:${process.env.MPESA_CONSUMER_SECRET}`
  ).toString('base64');

  const { data } = await axios.get(
    `${getBaseUrl()}/oauth/v1/generate?grant_type=client_credentials`,
    { headers: { Authorization: `Basic ${auth}` } }
  );
  return data.access_token;
};

// POST /api/mpesa/stkpush
const initiateSTKPush = async (req, res) => {
  try {
    const { phoneNumber, amount, accountReference, transactionDesc } = req.body;
    if (!phoneNumber || !amount) {
      return res.status(400).json({ message: 'phoneNumber and amount are required' });
    }

    const formattedPhone = formatPhoneNumber(phoneNumber);
    const shortCode = process.env.MPESA_SHORTCODE;
    const passkey = process.env.MPESA_PASSKEY;
    const timestamp = getTimestamp();
    const password = Buffer.from(`${shortCode}${passkey}${timestamp}`).toString('base64');
    const accessToken = await getAccessToken();

    const payload = {
      BusinessShortCode: shortCode,
      Password: password,
      Timestamp: timestamp,
      TransactionType: 'CustomerPayBillOnline',
      Amount: Math.ceil(Number(amount)),
      PartyA: formattedPhone,
      PartyB: shortCode,
      PhoneNumber: formattedPhone,
      CallBackURL: process.env.MPESA_CALLBACK_URL,
      AccountReference: accountReference || 'SkillBridge',
      TransactionDesc: transactionDesc || 'SkillBridge Payment',
    };

    const { data } = await axios.post(
      `${getBaseUrl()}/mpesa/stkpush/v1/processrequest`,
      payload,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );

    const payment = await Payment.create({
      user: req.user._id,
      phoneNumber: formattedPhone,
      amount: Math.ceil(Number(amount)),
      accountReference: payload.AccountReference,
      transactionDesc: payload.TransactionDesc,
      merchantRequestID: data.MerchantRequestID,
      checkoutRequestID: data.CheckoutRequestID,
      status: 'PENDING',
    });

    res.status(200).json({
      message: 'STK Push sent to your phone',
      checkoutRequestID: data.CheckoutRequestID,
      paymentId: payment._id,
      darajaResponse: data,
    });
  } catch (error) {
    console.error('Daraja STK Push Error:', error.response?.data || error.message);
    res.status(500).json({
      message: 'Failed to initiate M-Pesa STK Push',
      error: error.response?.data || error.message,
    });
  }
};

// POST /api/mpesa/callback
const mpesaCallback = async (req, res) => {
  try {
    const callback = req.body?.Body?.stkCallback;
    if (!callback) {
      return res.status(200).json({ ResultCode: 0, ResultDesc: 'Accepted' });
    }

    const { CheckoutRequestID, ResultCode, ResultDesc, CallbackMetadata } = callback;
    const payment = await Payment.findOne({ checkoutRequestID: CheckoutRequestID });

    if (payment) {
      payment.resultCode = ResultCode;
      payment.resultDesc = ResultDesc;

      if (ResultCode === 0) {
        payment.status = 'COMPLETED';
        const items = CallbackMetadata?.Item || [];
        const receipt = items.find((item) => item.Name === 'MpesaReceiptNumber');
        if (receipt) payment.mpesaReceiptNumber = receipt.Value;
      } else {
        payment.status = 'FAILED';
      }
      await payment.save();
    }

    res.status(200).json({ ResultCode: 0, ResultDesc: 'Accepted' });
  } catch (error) {
    console.error('M-Pesa Callback Error:', error.message);
    res.status(200).json({ ResultCode: 0, ResultDesc: 'Accepted' });
  }
};

// GET /api/mpesa/my-payments
const getMyPayments = async (req, res) => {
  try {
    const payments = await Payment.find({ user: req.user._id }).sort({ createdAt: -1 });
    res.json(payments);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = { initiateSTKPush, mpesaCallback, getMyPayments };
