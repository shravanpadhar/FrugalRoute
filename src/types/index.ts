export type Tier = "cheap" | "strong";
export type ProviderName = "groq" | "gemini" | "openrouter";

export interface ChainEntry {
  provider: ProviderName;
  model: string;
  /** Extra request fields, e.g. reasoning_effort. */
  params?: Record<string, unknown>;
}

export interface TierConfig {
  timeout_ms: number;
  max_tokens: number;
  chain: ChainEntry[];
}

export interface TopFeature {
  name: string;
  contribution: number;
}

export interface Receipt {
  tier: Tier;
  p_hard: number;
  threshold: number;
  provider: string;
  model: string;
  cache_hit: boolean;
  forced: boolean;
  escalated: boolean;
  fallbacks_used: number;
  /** Providers that were tried or skipped before the one that answered. */
  skipped: { provider: ProviderName; reason: string }[];
  latency_ms: number;
  input_tokens: number;
  output_tokens: number;
  tokens_estimated: boolean;
  cost_usd: number;
  baseline_cost_usd: number;
  savings_pct: number;
  router_version: string;
}

export interface ChatResponse {
  answer: string;
  receipt: Receipt;
}

export interface RouteOnlyResponse {
  tier: Tier;
  p_hard: number;
  threshold: number;
  router_version: string;
  top_features: TopFeature[];
}

export type ErrorCode = "RATE_LIMITED" | "ALL_PROVIDERS_FAILED" | "BAD_INPUT" | "DAILY_CAP" | "INTERNAL";

export interface ApiError {
  error: { code: ErrorCode; message: string; retryAfterSec?: number };
}

export interface StatsResponse {
  days: number;
  totals: {
    requests: number;
    ok: number;
    errors: number;
    cheap_pct: number;
    cache_hit_pct: number;
    fallback_pct: number;
    cost_usd: number;
    baseline_cost_usd: number;
    savings_pct: number;
  };
  by_tier: { tier: string; requests: number; cost_usd: number }[];
  by_provider: { provider: string; requests: number }[];
  daily: { day: string; requests: number; cost_usd: number; baseline_cost_usd: number }[];
  latency: { p50: number | null; p95: number | null };
}
