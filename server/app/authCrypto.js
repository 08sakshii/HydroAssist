import { scrypt as scryptCb, randomBytes, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCb);

const N = 32768;
const R = 8;
const P = 1;
const KEYLEN = 64;
// The default scrypt memory limit makes N=32768 fail with
// "memory limit exceeded"; raise it explicitly.
const MAXMEM = 64 * 1024 * 1024;

const FORMAT =
  /^scrypt\$(\d+)\$(\d+)\$(\d+)\$([A-Za-z0-9+/=]+)\$([A-Za-z0-9+/=]+)$/;

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = await scrypt(password, salt, KEYLEN, {
    N,
    r: R,
    p: P,
    maxmem: MAXMEM,
  });
  return `scrypt$${N}$${R}$${P}$${salt.toString("base64")}$${hash.toString("base64")}`;
}

export function parseStored(stored) {
  const m = FORMAT.exec(stored || "");
  if (!m) return null;
  return {
    N: Number(m[1]),
    r: Number(m[2]),
    p: Number(m[3]),
    salt: Buffer.from(m[4], "base64"),
    hash: Buffer.from(m[5], "base64"),
  };
}

export async function verifyPassword(password, stored) {
  const parsed = parseStored(stored);
  if (!parsed) return { ok: false, needsRehash: false };
  const hash = await scrypt(password, parsed.salt, parsed.hash.length, {
    N: parsed.N,
    r: parsed.r,
    p: parsed.p,
    maxmem: MAXMEM,
  });
  const ok =
    hash.length === parsed.hash.length && timingSafeEqual(hash, parsed.hash);
  const needsRehash =
    parsed.N !== N ||
    parsed.r !== R ||
    parsed.p !== P ||
    parsed.hash.length !== KEYLEN;
  return { ok, needsRehash: ok && needsRehash };
}

// Constant-time-ish dummy verify for unknown emails so timing does not reveal
// whether an account exists. Always fails.
export async function dummyVerify() {
  const salt = randomBytes(16);
  await scrypt("dummy-password-for-timing", salt, KEYLEN, {
    N,
    r: R,
    p: P,
    maxmem: MAXMEM,
  });
  return { ok: false, needsRehash: false };
}

export const PASSWORD_MIN = 10;
export const PASSWORD_MAX = 128;

export function validatePassword(password, email) {
  if (typeof password !== "string") return "Password is required";
  if (password.length < PASSWORD_MIN)
    return `Password must be at least ${PASSWORD_MIN} characters`;
  if (password.length > PASSWORD_MAX)
    return `Password must be at most ${PASSWORD_MAX} characters`;
  if (email && password.toLowerCase() === String(email).toLowerCase())
    return "Password must not equal the email";
  return null;
}
