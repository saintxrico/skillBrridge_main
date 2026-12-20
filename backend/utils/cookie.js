// One place that decides how the auth cookie is set / cleared, so login and
// logout can never drift apart.
//
// Production (HTTPS, frontend and API on different hosts): SameSite=None + Secure.
// Local development (http://localhost): SameSite=Lax, not Secure.
export const AUTH_COOKIE = "sBridge";

const isProd = () => process.env.NODE_ENV === "production";

export const cookieOptions = () => ({
  httpOnly: true,
  secure: isProd(),
  sameSite: isProd() ? "none" : "lax",
  path: "/",
});

export const authCookieMaxAge = 2 * 24 * 60 * 60 * 1000; // 2 days, matches the JWT
