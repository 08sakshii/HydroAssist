// Auth configuration read lazily from process.env so tests can set values
// after import. No secrets are ever logged.

const EXAMPLE_SECRET_RE =
  /^(change-?me|replace-?me|example|your-?secret|secret|test-?secret)/i;

export function getAuthConfig() {
  const secret = process.env.JWT_SECRET || "";
  const expires = Number(process.env.JWT_EXPIRES_HOURS || 8);
  const samesite = (process.env.COOKIE_SAMESITE || "lax").toLowerCase();
  const secureRaw = (process.env.COOKIE_SECURE || "auto").toLowerCase();
  const enabled = (process.env.AUTH_ENABLED || "on").toLowerCase() !== "off";
  const nodeEnv = process.env.NODE_ENV || "development";

  const secure =
    secureRaw === "true"
      ? true
      : secureRaw === "false"
        ? false
        : nodeEnv === "production";

  return {
    enabled,
    nodeEnv,
    jwtSecret: secret,
    jwtSecretOk: secret.length >= 32 && !EXAMPLE_SECRET_RE.test(secret),
    jwtExpiresHours: Number.isFinite(expires) && expires > 0 ? expires : 8,
    cookieName: "hydro_session",
    cookieSameSite: ["lax", "strict", "none"].includes(samesite)
      ? samesite
      : "lax",
    cookieSecure: secure,
    trustProxy: (process.env.TRUST_PROXY || "false").toLowerCase() === "true",
  };
}

export function assertSecretOk(cfg) {
  if (!cfg.jwtSecretOk) {
    console.error(
      "[auth] JWT_SECRET is missing or weak (need >=32 chars, not the example text). Auth routes are disabled (503).",
    );
    return false;
  }
  return true;
}
