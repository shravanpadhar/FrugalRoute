import { describe, expect, it } from "vitest";
import { baselineCostUsd, costUsd, savingsPct } from "@/lib/cost";
import { modelKey, priceTable, tiers } from "@/lib/config";

describe("cost", () => {
  it("matches a hand calculation", () => {
    // 1,000 input at $0.17/M plus 500 output at $0.36/M
    expect(costUsd("groq:openai/gpt-oss-20b", 1000, 500)).toBeCloseTo(0.00035, 12);
  });

  it("prices the baseline with the strong tier's first model", () => {
    // 1,000 input at $0.33/M plus 500 output at $0.71/M
    expect(baselineCostUsd(1000, 500)).toBeCloseTo(0.000685, 12);
  });

  it("throws rather than guessing a missing price", () => {
    expect(() => costUsd("groq:unknown", 1, 1)).toThrow(/No price/);
  });

  it("has a price for every configured model", () => {
    for (const tier of Object.values(tiers)) {
      for (const entry of tier.chain) expect(priceTable).toHaveProperty([modelKey(entry)]);
    }
  });

  it("reports savings as a percentage", () => {
    expect(savingsPct(1, 4)).toBe(75);
    expect(savingsPct(0, 0)).toBe(0);
  });
});
