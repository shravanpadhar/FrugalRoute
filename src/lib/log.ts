import "server-only";
import { getDb } from "./db";
import type { Tier } from "@/types";

/** Metadata only. There is deliberately no field for the prompt or the answer. */
export interface LogRow {
  prompt_hash: string;
  prompt_chars: number;
  router_version: string;
  p_hard: number | null;
  tier: Tier;
  forced: boolean;
  provider: string | null;
  model: string | null;
  cache_hit: boolean;
  fallbacks_used: number;
  latency_ms: number;
  input_tokens: number;
  output_tokens: number;
  cost_usd: number;
  baseline_cost_usd: number;
  status: "ok" | "error";
  error_code: string | null;
}

export function buildInsert(row: LogRow) {
  const columns = Object.keys(row) as (keyof LogRow)[];
  return {
    text: `INSERT INTO requests (${columns.join(", ")}) VALUES (${columns.map((_, i) => `$${i + 1}`).join(", ")})`,
    params: columns.map((column) => row[column]),
  };
}

/** Never throws: a logging failure must not cost the user their answer. */
export async function logRequest(row: LogRow): Promise<void> {
  try {
    const db = getDb();
    if (!db) return;
    const { text, params } = buildInsert(row);
    await db(text, params);
  } catch (error) {
    console.error("request log failed:", (error as Error).message);
  }
}
