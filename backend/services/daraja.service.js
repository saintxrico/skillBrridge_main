import axios from "axios";

const getBaseUrl = () =>
  (process.env.DARAJA_BASE_URL || "https://sandbox.safaricom.co.ke").replace(/\/$/, "");

let cachedToken = null;
let tokenExpiresAt = 0;

export async function getAccessToken() {
  const consumerKey = process.env.DARAJA_CONSUMER_KEY;
  const consumerSecret = process.env.DARAJA_CONSUMER_SECRET;
  const baseUrl = getBaseUrl();

  if (!consumerKey || !consumerSecret) {
    throw new Error("Daraja consumer credentials are missing");
  }

  if (cachedToken && Date.now() < tokenExpiresAt) {
    return cachedToken;
  }

  const credentials = Buffer.from(`${consumerKey}:${consumerSecret}`).toString("base64");

  try {
    const response = await axios.get(
      `${baseUrl}/oauth/v1/generate?grant_type=client_credentials`,
      {
        headers: {
          Authorization: `Basic ${credentials}`,
          Accept: "application/json"
        },
        timeout: 15000
      }
    );

    if (!response.data?.access_token) {
      throw new Error("Daraja did not return an access token");
    }

    cachedToken = response.data.access_token;
    const expiresIn = Number(response.data.expires_in) || 3599;
    tokenExpiresAt = Date.now() + Math.max(expiresIn - 60, 60) * 1000;

    return cachedToken;
  } catch (error) {
    cachedToken = null;
    tokenExpiresAt = 0;
    console.error("Daraja OAuth error:", error.response?.data || error.message);
    throw new Error("Daraja authentication failed");
  }
}

const normalizeKenyanPhone = (phoneNumber) => {
  let phone = String(phoneNumber || "").replace(/[\s-]/g, "");

  if (phone.startsWith("+")) phone = phone.slice(1);
  if (phone.startsWith("0")) phone = `254${phone.slice(1)}`;

  if (!/^254[17]\d{8}$/.test(phone)) {
    throw new Error("Enter a valid Kenyan M-Pesa number, for example 0712345678");
  }

  return phone;
};

const getNairobiTimestamp = () => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23"
  }).formatToParts(new Date());

  const part = (type) => parts.find((item) => item.type === type)?.value || "";

  return `${part("year")}${part("month")}${part("day")}${part("hour")}${part("minute")}${part("second")}`;
};

export async function initiateStkPush({ phoneNumber, jobId }) {
  const amount = Number(process.env.JOB_POSTING_FEE);
  const shortcode = process.env.DARAJA_SHORTCODE;
  const passkey = process.env.DARAJA_PASSKEY;
  const callbackUrl = process.env.DARAJA_CALLBACK_URL;

  if (!Number.isInteger(amount) || amount < 1) {
    throw new Error("JOB_POSTING_FEE must be a positive whole number");
  }

  if (!shortcode || !passkey || !callbackUrl) {
    throw new Error("Daraja shortcode, passkey, and callback URL must be configured");
  }

  if (!/^https:\/\//i.test(callbackUrl)) {
    throw new Error("DARAJA_CALLBACK_URL must be a public HTTPS URL");
  }

  const phone = normalizeKenyanPhone(phoneNumber);
  const timestamp = getNairobiTimestamp();
  const password = Buffer.from(`${shortcode}${passkey}${timestamp}`).toString("base64");
  const accessToken = await getAccessToken();

  const payload = {
    BusinessShortCode: shortcode,
    Password: password,
    Timestamp: timestamp,
    TransactionType: "CustomerPayBillOnline",
    Amount: amount,
    PartyA: phone,
    PartyB: shortcode,
    PhoneNumber: phone,
    CallBackURL: callbackUrl,
    AccountReference: `JOB${String(jobId).slice(-8)}`,
    TransactionDesc: "SkillBridge job posting"
  };

  try {
    const response = await axios.post(
      `${getBaseUrl()}/mpesa/stkpush/v1/processrequest`,
      payload,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json"
        },
        timeout: 20000
      }
    );

    if (response.data?.ResponseCode !== "0" || !response.data?.CheckoutRequestID) {
      console.error("Daraja STK Push rejected:", response.data);
      throw new Error(response.data?.ResponseDescription || "Daraja could not initiate the STK Push");
    }

    return response.data;
  } catch (error) {
    console.error("Daraja STK Push error:", error.response?.data || error.message);
    throw new Error(error.response?.data?.errorMessage || error.message || "Could not initiate M-Pesa payment");
  }
}
