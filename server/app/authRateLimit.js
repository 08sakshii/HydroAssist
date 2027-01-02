// Separate in-memory limiter for auth routes (window-based).
// Keys use req.ip; login keys also include the lowercased email.
const WINDOWS = {
  loginEmail: { limit: 5, ms: 15 * 60_000 },
  loginIp: { limit: 30, ms: 15 * 60_000 },
  registerIp: { limit: 5, ms: 60 * 60_000 },
};
const buckets = new Map();

export function checkAuthRate(bucketName, key) {
  const conf = WINDOWS[bucketName];
  if (!conf) return { allowed: true, retryAfter: 0 };
  const now = Date.now();
  const k = `${bucketName}:${key}`;
  let b = buckets.get(k);
  if (!b || now >= b.resetAt) {
    b = { count: 0, resetAt: now + conf.ms };
    buckets.set(k, b);
  }
  if (b.count >= conf.limit) {
    return {
      allowed: false,
      retryAfter: Math.max(1, Math.ceil((b.resetAt - now) / 1000)),
    };
  }
  b.count += 1;
  return { allowed: true, retryAfter: 0 };
}

const cleanup = setInterval(() => {
  const now = Date.now();
  for (const [k, b] of buckets.entries()) {
    if (now >= b.resetAt) buckets.delete(k);
  }
}, 600_000);
cleanup.unref?.();
