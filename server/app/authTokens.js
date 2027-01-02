import jwt from "jsonwebtoken";
import { getAuthConfig } from "./authConfig.js";

const ISS = "hydroassist";
const AUD = "hydroassist-web";

export function signToken(user) {
  const cfg = getAuthConfig();
  const expiresIn = `${cfg.jwtExpiresHours}h`;
  return jwt.sign({ tv: user.token_version }, cfg.jwtSecret, {
    algorithm: "HS256",
    subject: String(user.id),
    issuer: ISS,
    audience: AUD,
    expiresIn,
  });
}

export function verifyToken(token) {
  const cfg = getAuthConfig();
  try {
    return jwt.verify(token, cfg.jwtSecret, {
      algorithms: ["HS256"],
      issuer: ISS,
      audience: AUD,
    });
  } catch {
    return null;
  }
}

export function parseCookies(header) {
  const out = {};
  if (!header) return out;
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i === -1) continue;
    const k = part.slice(0, i).trim();
    const v = part.slice(i + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}

export function buildSetCookie(token) {
  const cfg = getAuthConfig();
  const maxAge = cfg.jwtExpiresHours * 3600;
  const parts = [
    `${cfg.cookieName}=${encodeURIComponent(token)}`,
    "HttpOnly",
    "Path=/",
    `SameSite=${cfg.cookieSameSite[0].toUpperCase()}${cfg.cookieSameSite.slice(1)}`,
    `Max-Age=${maxAge}`,
  ];
  if (cfg.cookieSecure) parts.push("Secure");
  return parts.join("; ");
}

export function buildClearCookie() {
  const cfg = getAuthConfig();
  const parts = [
    `${cfg.cookieName}=`,
    "HttpOnly",
    "Path=/",
    `SameSite=${cfg.cookieSameSite[0].toUpperCase()}${cfg.cookieSameSite.slice(1)}`,
    "Max-Age=0",
  ];
  if (cfg.cookieSecure) parts.push("Secure");
  return parts.join("; ");
}
