import type { KVStore } from "./kv";

const DEFAULT_OPEN_SEC = 60;
export const MAX_OPEN_SEC = 300;
const FAILURE_LIMIT = 3;
const FAILURE_WINDOW_SEC = 120;
const LOW_SEC = 30;

export interface CircuitBreaker {
  isOpen(key: string): Promise<boolean>;
  open(key: string, seconds?: number): Promise<void>;
  recordFailure(key: string): Promise<void>;
  markLow(key: string): Promise<void>;
  isLow(key: string): Promise<boolean>;
}

/** Store errors are swallowed: a broken Redis should not stop requests reaching a provider. */
export function createCircuitBreaker(store: KVStore): CircuitBreaker {
  const safe = async <T>(run: () => Promise<T>, fallback: T) => {
    try {
      return await run();
    } catch (error) {
      console.error("circuit store error:", (error as Error).message);
      return fallback;
    }
  };

  const open = (key: string, seconds = DEFAULT_OPEN_SEC) =>
    safe(() => store.set(`cb:${key}`, "open", Math.min(Math.max(1, Math.ceil(seconds)), MAX_OPEN_SEC)), undefined);

  return {
    open,
    isOpen: (key) => safe(async () => (await store.get(`cb:${key}`)) !== null, false),
    async recordFailure(key) {
      const count = await safe(() => store.incr(`cbfail:${key}`, FAILURE_WINDOW_SEC), 0);
      if (count >= FAILURE_LIMIT) await open(key);
    },
    markLow: (key) => safe(() => store.set(`low:${key}`, 1, LOW_SEC), undefined),
    isLow: (key) => safe(async () => (await store.get(`low:${key}`)) !== null, false),
  };
}
