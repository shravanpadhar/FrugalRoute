import "server-only";
import { Ratelimit } from "@upstash/ratelimit";
import { getEnv } from "./env";
import { getStore, KEY_PREFIX, UpstashStore, type KVStore } from "./kv";
import { sha256 } from "./normalize";

export type LimitResult = { ok: true } | { ok: false; code: "RATE_LIMITED" | "DAILY_CAP"; retryAfterSec: number };

const WINDOW_MS = 60_000;
const limiters = new Map<string, Ratelimit>();
const memoryHits = new WeakMap<KVStore, Map<string, number[]>>();

export function clientIp(headers: Headers): string {
  // Vercel overwrites x-forwarded-for, so the first entry is the real client there.
  return headers.get("x-forwarded-for")?.split(",")[0].trim() || headers.get("x-real-ip") || "unknown";
}

async function slidingWindow(scope: string, id: string, limit: number): Promise<number> {
  const store = getStore();
  if (store instanceof UpstashStore) {
    const name = `${scope}:${limit}`;
    let limiter = limiters.get(name);
    if (!limiter) {
      limiter = new Ratelimit({
        redis: store.redis,
        limiter: Ratelimit.slidingWindow(limit, "60 s"),
        prefix: `${KEY_PREFIX}rl:${scope}`,
      });
      limiters.set(name, limiter);
    }
    const { success, reset } = await limiter.limit(id);
    return success ? 0 : Math.max(1, Math.ceil((reset - Date.now()) / 1000));
  }

  let hits = memoryHits.get(store);
  if (!hits) memoryHits.set(store, (hits = new Map()));
  const now = Date.now();
  const key = `${scope}:${id}`;
  const recent = (hits.get(key) ?? []).filter((t) => t > now - WINDOW_MS);
  if (recent.length >= limit) {
    hits.set(key, recent);
    return Math.max(1, Math.ceil((recent[0] + WINDOW_MS - now) / 1000));
  }
  hits.set(key, [...recent, now]);
  return 0;
}

export const dailyKey = (now = new Date()) => `rl:daily:${now.toISOString().slice(0, 10)}`;

/** Per-IP sliding window first, then the global daily cap that protects the free quotas. */
export async function checkChatLimit(ip: string): Promise<LimitResult> {
  const env = getEnv();
  const wait = await slidingWindow("ip", sha256(ip), env.PER_IP_PER_MINUTE);
  if (wait) return { ok: false, code: "RATE_LIMITED", retryAfterSec: wait };

  const now = new Date();
  const count = await getStore().incr(dailyKey(now), 26 * 60 * 60);
  if (count > env.DAILY_REQUEST_CAP) {
    const midnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
    return { ok: false, code: "DAILY_CAP", retryAfterSec: Math.ceil((midnight - now.getTime()) / 1000) };
  }
  return { ok: true };
}

/** /api/route-only calls no model, so it gets a looser limit and no daily cap. */
export async function checkRouteLimit(ip: string): Promise<LimitResult> {
  const wait = await slidingWindow("route", sha256(ip), 30);
  return wait ? { ok: false, code: "RATE_LIMITED", retryAfterSec: wait } : { ok: true };
}
