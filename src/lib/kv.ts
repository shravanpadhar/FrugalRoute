import "server-only";
import { Redis } from "@upstash/redis";
import { getEnv } from "./env";

export interface KVStore {
  readonly kind: "upstash" | "memory";
  get<T>(key: string): Promise<T | null>;
  set(key: string, value: unknown, ttlSec: number): Promise<void>;
  /** Increment a counter; the TTL is set when the counter is created. */
  incr(key: string, ttlSec: number): Promise<number>;
  ping(): Promise<boolean>;
}

export class MemoryStore implements KVStore {
  readonly kind = "memory";
  private data = new Map<string, { value: unknown; expiresAt: number }>();

  constructor(private readonly now: () => number = Date.now) {}

  private live(key: string) {
    const item = this.data.get(key);
    if (item && item.expiresAt <= this.now()) {
      this.data.delete(key);
      return undefined;
    }
    return item;
  }

  async get<T>(key: string) {
    return (this.live(key)?.value as T) ?? null;
  }

  async set(key: string, value: unknown, ttlSec: number) {
    this.data.set(key, { value, expiresAt: this.now() + ttlSec * 1000 });
  }

  async incr(key: string, ttlSec: number) {
    const item = this.live(key);
    if (item) return (item.value = (item.value as number) + 1) as number;
    await this.set(key, 1, ttlSec);
    return 1;
  }

  async ping() {
    return true;
  }
}

/** Every key starts with this, so the app can share one Upstash database with other projects. */
export const KEY_PREFIX = "frugalroute:";

export class UpstashStore implements KVStore {
  readonly kind = "upstash";
  constructor(readonly redis: Redis) {}

  get<T>(key: string) {
    return this.redis.get<T>(KEY_PREFIX + key);
  }

  async set(key: string, value: unknown, ttlSec: number) {
    await this.redis.set(KEY_PREFIX + key, value, { ex: ttlSec });
  }

  async incr(key: string, ttlSec: number) {
    const [count] = await this.redis.multi().incr(KEY_PREFIX + key).expire(KEY_PREFIX + key, ttlSec, "NX").exec<[number, number]>();
    return count;
  }

  async ping() {
    return (await this.redis.ping()) === "PONG";
  }
}

let store: KVStore | undefined;

export function getStore(): KVStore {
  if (store) return store;
  const env = getEnv();
  if (env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN) {
    store = new UpstashStore(
      new Redis({ url: env.UPSTASH_REDIS_REST_URL, token: env.UPSTASH_REDIS_REST_TOKEN }),
    );
  } else if (process.env.VERCEL) {
    // Memory counters do not survive between serverless instances, so a public
    // deployment without Redis would leave the API keys unprotected.
    throw new Error("Upstash Redis is not configured");
  } else {
    console.warn("Upstash is not configured: using an in-memory store (local development only).");
    store = new MemoryStore();
  }
  return store;
}

export function resetStore(next?: KVStore) {
  store = next;
}
