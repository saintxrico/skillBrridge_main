// Safaricom Daraja (M-Pesa) integration.
//
//  getAccessToken()   -> OAuth token (cached until shortly before it expires)
//  normalizeMsisdn()  -> 0712345678 / +254712345678 -> 254712345678 (or null)
//  initiateStkPush()  -> sends the payment prompt to the customer's phone
//  queryStkStatus()   -> asks Safaricom what happened to a prompt (used when the callback is late)
//
// All credentials come from environment variables and never leave the backend.
import dotenv from "dotenv";
import axios from "axios";

dotenv.config();

const baseUrl = () => (process.env.DARAJA_BASE_URL || "").replace(/\/+$/, "");

let cachedToken = null; // { token, expiresAt }

export async function getAccessToken() {
  // Re-use a token that still has more than a minute left.
  if (cachedToken && cachedToken.expiresAt - Date.now() > 60 * 1000) {
    return cachedToken.token;
  }

  const consumerKey = process.env.DARAJA_CONSUMER_KEY;   // identifies your app to Daraja
  const consumerSecret = process.env.DARAJA_CONSUMER_SECRET;  // the app's password
  if (!consumerKey || !consumerSecret || !baseUrl()) {
    throw new Error("Daraja environment variables are missing");
  }

  // Daraja wants "key:secret" encoded in Base64 and sent as Basic auth.
  const credentials = Buffer
    .from(`${consumerKey}:${consumerSecret}`)
    .toString("base64");

  try {
    const response = await axios.get(
      `${baseUrl()}/oauth/v1/generate?grant_type=client_credentials`,
      {
        headers: {
          Authorization: `Basic ${credentials}`,
          Accept: "application/json"
        },
        timeout: 15000
      }
    );

    const data = response.data;

    if (!data?.access_token) {
      console.error("Daraja authentication error:", data);
      throw new Error("Daraja authentication failed");
    }

    const lifetimeMs = (Number(data.expires_in) || 3599) * 1000;
    cachedToken = { token: data.access_token, expiresAt: Date.now() + lifetimeMs };

    return data.access_token;
  } catch (error) {
    cachedToken = null;
    console.error("Daraja authentication error:", error.response?.data || error.message);
    throw new Error("Daraja authentication failed");
  }
}

// Kenyan M-Pesa numbers: 2547XXXXXXXX or 2541XXXXXXXX. Returns null when invalid.
export function normalizeMsisdn(phoneNumber) {
  let phone = String(phoneNumber ?? "").replace(/[\s-]+/g, "");

  if (phone.startsWith("+")) phone = phone.slice(1);
  if (phone.startsWith("0")) phone = "254" + phone.slice(1);

  return /^254[17]\d{8}$/.test(phone) ? phone : null;
}

// Daraja requires the timestamp in Nairobi time: YYYYMMDDHHmmss
function nairobiTimestamp() {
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

  const getPart = (type) => parts.find((part) => part.type === type).value;

  return (
    getPart("year") +
    getPart("month") +
    getPart("day") +
    getPart("hour") +
    getPart("minute") +
    getPart("second")
  );
}

// Password = Base64(shortcode + passkey + timestamp)
function stkPassword(shortcode, passkey, timestamp) {
  return Buffer.from(`${shortcode}${passkey}${timestamp}`).toString("base64");
}

export function getJobPostingFee() {
  const amount = Number(process.env.JOB_POSTING_FEE);
  if (!Number.isInteger(amount) || amount < 1) {
    throw new Error("Invalid job posting fee configuration");
  }
  return amount;
}

function requireConfig(names) {
  const missing = names.filter((name) => !process.env[name]);
  if (missing.length > 0) {
    console.error("Missing Daraja configuration:", missing);
    throw new Error("Missing Daraja STK Push configuration");
  }
}

// `phone` must already be normalized (see normalizeMsisdn).
// The AMOUNT is read from the server's environment, never from the browser.
export async function initiateStkPush({ phone, jobId }) {
  const amount = getJobPostingFee();
  requireConfig(["DARAJA_SHORTCODE", "DARAJA_PASSKEY", "DARAJA_CALLBACK_URL", "DARAJA_BASE_URL"]);

  const shortcode = process.env.DARAJA_SHORTCODE;
  const passkey = process.env.DARAJA_PASSKEY;

  // The callback URL carries a secret so that only Safaricom (who we gave the URL to)
  // can report a payment as successful.
  let callbackUrl = process.env.DARAJA_CALLBACK_URL;
  if (process.env.DARAJA_CALLBACK_SECRET) {
    const url = new URL(callbackUrl);
    url.searchParams.set("token", process.env.DARAJA_CALLBACK_SECRET);
    callbackUrl = url.toString();
  }

  const timestamp = nairobiTimestamp();
  const accessToken = await getAccessToken();

  const payload = {
    BusinessShortCode: shortcode, // Your PayBill / Till (store) number.
    Password: stkPassword(shortcode, passkey, timestamp),
    Timestamp: timestamp,
    // PayBill = CustomerPayBillOnline, Till number = CustomerBuyGoodsOnline
    TransactionType: process.env.DARAJA_TRANSACTION_TYPE || "CustomerPayBillOnline",
    Amount: amount,
    PartyA: phone, // The customer paying
    PartyB: shortcode, // The business receiving the money
    PhoneNumber: phone, // Where the prompt is sent
    CallBackURL: callbackUrl, // Where Daraja reports the result
    AccountReference: `JOB${String(jobId).slice(-8)}`,
    TransactionDesc: "SkillBridge job posting"
  };

  try {
    const response = await axios.post(
      `${baseUrl()}/mpesa/stkpush/v1/processrequest`,
      payload,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json"
        },
        timeout: 30000
      }
    );

    const data = response.data;

    if (String(data?.ResponseCode) !== "0") {
      console.error("Daraja STK Push error:", data);
      throw new Error("Could not initiate M-Pesa payment");
    }

    return data;
  } catch (error) {
    if (error.response) {
      console.error("Daraja STK Push error:", error.response.status, error.response.data);
    }
    throw new Error("Could not initiate M-Pesa payment");
  }
}

// Ask Safaricom about the outcome of a prompt we already sent.
// Returns { resultCode: number, resultDesc: string } when Safaricom has a final answer,
// or null while the transaction is still being processed.
export async function queryStkStatus(checkoutRequestId) {
  requireConfig(["DARAJA_SHORTCODE", "DARAJA_PASSKEY", "DARAJA_BASE_URL"]);

  const shortcode = process.env.DARAJA_SHORTCODE;
  const timestamp = nairobiTimestamp();
  const accessToken = await getAccessToken();

  try {
    const response = await axios.post(
      `${baseUrl()}/mpesa/stkpushquery/v1/query`,
      {
        BusinessShortCode: shortcode,
        Password: stkPassword(shortcode, process.env.DARAJA_PASSKEY, timestamp),
        Timestamp: timestamp,
        CheckoutRequestID: checkoutRequestId
      },
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json"
        },
        timeout: 20000
      }
    );

    const data = response.data;
    if (data?.ResultCode === undefined || data?.ResultCode === "") return null;

    return {
      resultCode: Number(data.ResultCode),
      resultDesc: data.ResultDesc || ""
    };
  } catch (error) {
    // While a transaction is still in flight Daraja answers with an error body
    // ("The transaction is being processed"). That just means "ask again later".
    console.warn("Daraja STK query not final yet:", error.response?.data?.errorMessage || error.message);
    return null;
  }
}
