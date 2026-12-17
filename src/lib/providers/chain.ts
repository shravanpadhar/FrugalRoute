import { modelKey } from "../config";
import type { CircuitBreaker } from "../circuit";
import { MAX_OPEN_SEC } from "../circuit";
import { ProviderError, type CallModel, type Message, type ModelResult } from "./types";
import type { ChainEntry, ProviderName, Tier, TierConfig } from "@/types";

export interface Attempt {
  provider: ProviderName;
  model: string;
  outcome: "ok" | "circuit_open" | "no_key" | ProviderError["kind"];
}

export class BadInputError extends Error {}

export class AllProvidersFailedError extends Error {
  constructor(readonly attempts: Attempt[]) {
    super("All providers failed");
  }
}

export interface ChainDeps {
  call: CallModel;
  breaker: CircuitBreaker;
  hasKey: (provider: ProviderName) => boolean;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
}

export interface ChainResult {
  result: ModelResult;
  entry: ChainEntry;
  tier: Tier;
  escalated: boolean;
  fallbacksUsed: number;
  attempts: Attempt[];
}

/** Total time for one request, below the 60 s function limit. */
export const DEADLINE_MS = 52_000;
const MIN_CALL_MS = 2_000;

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

interface Request {
  messages: Message[];
  temperature: number;
}

async function tryChain(
  config: TierConfig,
  request: Request,
  deps: ChainDeps,
  deadline: number,
  attempts: Attempt[],
): Promise<{ result: ModelResult; entry: ChainEntry } | null> {
  const { call, breaker, hasKey, sleep = wait, now = Date.now } = deps;

  // Providers that are nearly out of quota go to the back of the queue.
  const low = await Promise.all(config.chain.map((entry) => breaker.isLow(modelKey(entry))));
  const ordered = [...config.chain.filter((_, i) => !low[i]), ...config.chain.filter((_, i) => low[i])];

  for (const entry of ordered) {
    const key = modelKey(entry);
    const record = (outcome: Attempt["outcome"]) =>
      attempts.push({ provider: entry.provider, model: entry.model, outcome });

    if (!hasKey(entry.provider)) {
      record("no_key");
      continue;
    }
    if (await breaker.isOpen(key)) {
      record("circuit_open");
      continue;
    }

    // A 5xx or network error is retried once on the same provider.
    for (let retried = false; ; retried = true) {
      const timeoutMs = Math.min(config.timeout_ms, deadline - now());
      if (timeoutMs < MIN_CALL_MS) return null;
      try {
        const result = await call({ ...entry, ...request, maxTokens: config.max_tokens, timeoutMs });
        record("ok");
        const remaining = result.rawHeaders["x-ratelimit-remaining-requests"];
        if (entry.provider === "groq" && remaining !== undefined && Number(remaining) <= 2) {
          await breaker.markLow(key);
        }
        return { result, entry };
      } catch (error) {
        if (!(error instanceof ProviderError)) throw error;
        if (error.kind === "bad_request") {
          console.error(`${key} rejected the request: ${error.message}`);
          throw new BadInputError(error.message);
        }
        if (error.kind === "server" && !retried) {
          await sleep(400 + Math.random() * 400);
          continue;
        }
        record(error.kind);
        if (error.kind === "rate_limit") {
          await breaker.open(key, error.retryAfterSec);
        } else if (error.kind === "auth") {
          console.error(`${entry.provider} rejected our credentials`);
          await breaker.open(key, MAX_OPEN_SEC);
        } else if (error.kind === "decommissioned") {
          console.error(`${key} looks decommissioned: update config/models.json`);
          await breaker.open(key, MAX_OPEN_SEC);
        } else {
          await breaker.recordFailure(key);
        }
        break;
      }
    }
  }
  return null;
}

/** Walk the tier's fallback chain; if the cheap tier is exhausted, try the strong chain once. */
export async function runChain(
  tier: Tier,
  tiers: Record<Tier, TierConfig>,
  request: Request,
  deps: ChainDeps,
): Promise<ChainResult> {
  const deadline = (deps.now ?? Date.now)() + DEADLINE_MS;
  const attempts: Attempt[] = [];
  const order: Tier[] = tier === "cheap" ? ["cheap", "strong"] : ["strong"];

  for (const current of order) {
    const found = await tryChain(tiers[current], request, deps, deadline, attempts);
    if (found) {
      return {
        ...found,
        tier: current,
        escalated: current !== tier,
        // A provider without a key is configuration, not a fallback.
        fallbacksUsed: attempts.filter((a) => a.outcome !== "ok" && a.outcome !== "no_key").length,
        attempts,
      };
    }
  }
  throw new AllProvidersFailedError(attempts);
}
