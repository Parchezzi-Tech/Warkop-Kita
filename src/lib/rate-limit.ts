// Lightweight sliding-window rate limiter for login & public form endpoints.
// Safe for single-node Next.js / cPanel / VPS deployments.

interface Bucket {
  timestamps: number[];
}

const store = new Map<string, Bucket>();

// Periodic cleanup to avoid unbounded memory growth
let lastCleanup = Date.now();
function cleanupOldBuckets(now: number, maxWindowMs: number) {
  if (now - lastCleanup < 60_000) return;
  lastCleanup = now;
  for (const [key, bucket] of store.entries()) {
    const valid = bucket.timestamps.filter((ts) => now - ts < maxWindowMs);
    if (valid.length === 0) {
      store.delete(key);
    } else {
      bucket.timestamps = valid;
    }
  }
}

export function getClientIp(request: Request): string {
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  const realIp = request.headers.get("x-real-ip");
  if (realIp) return realIp.trim();
  return "local";
}

export function checkRateLimit(params: {
  key: string;
  limit: number;
  windowMs: number;
}): { allowed: boolean; remaining: number; retryAfterSec: number } {
  const now = Date.now();
  cleanupOldBuckets(now, Math.max(params.windowMs, 15 * 60_000));

  const bucket = store.get(params.key) ?? { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter(
    (ts) => now - ts < params.windowMs
  );

  if (bucket.timestamps.length >= params.limit) {
    const oldest = bucket.timestamps[0] ?? now;
    const retryAfterSec = Math.max(
      1,
      Math.ceil((params.windowMs - (now - oldest)) / 1000)
    );
    store.set(params.key, bucket);
    return { allowed: false, remaining: 0, retryAfterSec };
  }

  bucket.timestamps.push(now);
  store.set(params.key, bucket);
  return {
    allowed: true,
    remaining: Math.max(0, params.limit - bucket.timestamps.length),
    retryAfterSec: 0,
  };
}
