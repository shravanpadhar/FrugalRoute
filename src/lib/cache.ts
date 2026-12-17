import "server-only";
import { CACHE_TTL_SEC } from "./config";
import { getStore } from "./kv";
import type { Tier } from "@/types";

export interface CachedAnswer {
  answer: string;
  tier: Tier;
  provider: string;
  model: string;
  input_tokens: number;
  output_tokens: number;
}

// A cache outage must never break a request, so errors only get logged.
export async function getCached(hash: string): Promise<CachedAnswer | null> {
  try {
    return await getStore().get<CachedAnswer>(`cache:${hash}`);
  } catch (error) {
    console.error("cache read failed:", (error as Error).message);
    return null;
  }
}

export async function setCached(hash: string, value: CachedAnswer): Promise<void> {
  try {
    await getStore().set(`cache:${hash}`, value, CACHE_TTL_SEC);
  } catch (error) {
    console.error("cache write failed:", (error as Error).message);
  }
}
