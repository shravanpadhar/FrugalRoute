import models from "../../config/models.json";
import prices from "../../config/prices.json";
import type { ChainEntry, Tier, TierConfig } from "@/types";

export interface Price {
  input: number;
  output: number;
  source_url: string;
  note?: string;
}

export const tiers = models.tiers as unknown as Record<Tier, TierConfig>;
export const priceTable = prices.per_million_tokens as Record<string, Price>;
export const pricesCheckedOn: string = prices.checked_on;

export const modelKey = (entry: Pick<ChainEntry, "provider" | "model">) => `${entry.provider}:${entry.model}`;

/** The "always use the strong model" baseline is the strong tier's first choice. */
export const baselineKey = () => modelKey(tiers.strong.chain[0]);

export const LIVE_SYSTEM_PROMPT = `You are a helpful, accurate assistant. Answer clearly and concisely.
If the question needs calculation, show brief steps, then the final answer.
If you are not sure, say so. Do not invent facts, links or citations.
Keep answers under 250 words unless the user asks for more.`;

export const LIVE_TEMPERATURE = 0.3;
export const MAX_PROMPT_CHARS = 2000;
export const CACHE_TTL_SEC = 7 * 24 * 60 * 60;
