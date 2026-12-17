import { baselineKey, priceTable } from "./config";

export function costUsd(key: string, inputTokens: number, outputTokens: number): number {
  const price = priceTable[key];
  if (!price) throw new Error(`No price for ${key} in config/prices.json`);
  return (inputTokens * price.input + outputTokens * price.output) / 1e6;
}

/** What the strong tier's primary model would charge for the same token counts (an estimate). */
export function baselineCostUsd(inputTokens: number, outputTokens: number): number {
  return costUsd(baselineKey(), inputTokens, outputTokens);
}

export function savingsPct(cost: number, baseline: number): number {
  if (baseline <= 0) return 0;
  return Math.round((1 - cost / baseline) * 1000) / 10;
}
