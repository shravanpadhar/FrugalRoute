import { describe, expect, it } from "vitest";
import { buildInsert, type LogRow } from "@/lib/log";
import { buildStatsQueries, getStats } from "@/lib/stats";

describe("SQL builders", () => {
  it("uses placeholders for every logged value", () => {
    const row: LogRow = {
      prompt_hash: "h", prompt_chars: 2, router_version: "v", p_hard: null, tier: "cheap", forced: false,
      provider: "groq", model: "m'; DROP TABLE requests;--", cache_hit: false, fallbacks_used: 0, latency_ms: 1,
      input_tokens: 1, output_tokens: 1, cost_usd: 0, baseline_cost_usd: 0, status: "ok", error_code: null,
    };
    const { text, params } = buildInsert(row);
    expect(text).not.toContain("DROP");
    expect(params).toHaveLength(17);
    expect(text).toContain("$17");
  });

  it("passes the day range as a parameter", () => {
    for (const query of Object.values(buildStatsQueries(5))) {
      expect(query.params).toEqual([5]);
      expect(query.text).toContain("make_interval(days => $1::int)");
    }
  });

  it("turns database strings into numbers and percentages", async () => {
    const stats = await getStats(async (text) => {
      if (text.includes("percentile_cont")) {
        return [{ requests: "10", ok: "8", errors: "2", cheap: "6", cache_hits: "1", with_fallback: "2",
                  cost_usd: "0.25", baseline_cost_usd: "1.00", p50: 400.4, p95: 900.6 }];
      }
      if (text.includes("GROUP BY tier")) return [{ tier: "cheap", requests: "6", cost_usd: "0.1" }];
      return [];
    }, 7);
    expect(stats.totals).toMatchObject({ requests: 10, cheap_pct: 75, savings_pct: 75, fallback_pct: 20 });
    expect(stats.latency).toEqual({ p50: 400, p95: 901 });
    expect(stats.by_tier[0].requests).toBe(6);
  });

  it("handles an empty table", async () => {
    const stats = await getStats(async () => [], 1);
    expect(stats.totals.savings_pct).toBe(0);
    expect(stats.latency.p50).toBeNull();
  });
});
