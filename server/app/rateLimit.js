// Simple in-memory token bucket: 30 requests per minute per IP.
const BUCKET_SIZE = 30;
const REFILL_MS = 60_000 / BUCKET_SIZE; // 2000 ms per token
const buckets = new Map();

export function checkRate(ip) {
  const now = Date.now();
  let b = buckets.get(ip);
  if (!b) {
    b = { tokens: BUCKET_SIZE, last: now };
    buckets.set(ip, b);
  }
  const elapsed = now - b.last;
  b.tokens = Math.min(BUCKET_SIZE, b.tokens + elapsed / REFILL_MS);
  b.last = now;
  if (b.tokens < 1) return false;
  b.tokens -= 1;
  return true;
}

setInterval(() => {
  const cutoff = Date.now() - 3600_000;
  for (const [ip, b] of buckets.entries()) {
    if (b.last < cutoff) buckets.delete(ip);
  }
}, 600_000).unref?.();
