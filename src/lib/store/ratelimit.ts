import { redis } from "@/lib/server/redis";

/**
 * Sliding-ish window rate limit. With REDIS_URL set it is shared across
 * server instances (INCR + EXPIRE); otherwise it is per process.
 */
export const RATE_WINDOW_MS = 60_000;
export const RATE_MAX = 5;

const g = globalThis as unknown as { __fpRate?: Map<string, number[]> };

/** Returns true if the action is allowed (and counts it). */
export async function rateLimit(key: string, max = RATE_MAX, windowMs = RATE_WINDOW_MS): Promise<boolean> {
  const client = await redis();
  if (client) {
    try {
      const k = `fp:rl:${key}:${Math.floor(Date.now() / windowMs)}`;
      const n = await client.incr(k);
      if (n === 1) await client.pexpire(k, windowMs);
      return n <= max;
    } catch (e) {
      console.error("[redis] rate limit failed, using in-process limit:", (e as Error).message);
    }
  }
  const map: Map<string, number[]> = (g.__fpRate ??= new Map());
  const now = Date.now();
  const hits = (map.get(key) ?? []).filter((t) => now - t < windowMs);
  if (hits.length >= max) {
    map.set(key, hits);
    return false;
  }
  hits.push(now);
  map.set(key, hits);
  return true;
}

/** Tests/cleanup job: forget in-process counters. */
export function clearLocalRateLimits(olderThanMs = RATE_WINDOW_MS) {
  const map = g.__fpRate;
  if (!map) return 0;
  const now = Date.now();
  let n = 0;
  for (const [k, hits] of map) {
    const kept = hits.filter((t) => now - t < olderThanMs);
    if (kept.length === 0) { map.delete(k); n++; } else map.set(k, kept);
  }
  return n;
}
