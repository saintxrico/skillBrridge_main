//This controller handles the Daraja authentication test endpoint (admin only).
import { getAccessToken } from "../services/daraja.service.js";

export const darajaAuth = async (req, res) => {
  try {
    const token = await getAccessToken();

    return res.status(200).json({
      success: true,
      message: "Successfully authenticated with Daraja",
      // We only confirm that a token was received. The token itself is a credential
      // and stays on the backend.
      tokenReceived: Boolean(token)
    });
  } catch (error) {
    console.error("Daraja authentication failed:", error.message);

    return res.status(502).json({
      success: false,
      message: "Could not authenticate with Daraja"
    });
  }
};
