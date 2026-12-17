import type { Query } from "./db";
import type { StatsResponse } from "@/types";

const SINCE = "created_at >= now() - make_interval(days => $1::int)";

export function buildStatsQueries(days: number) {
  const params = [days];
  return {
    totals: {
      text: `SELECT
        count(*) AS requests,
        count(*) FILTER (WHERE status = 'ok') AS ok,
        count(*) FILTER (WHERE status = 'error') AS errors,
        count(*) FILTER (WHERE status = 'ok' AND tier = 'cheap') AS cheap,
        count(*) FILTER (WHERE cache_hit) AS cache_hits,
        count(*) FILTER (WHERE fallbacks_used > 0) AS with_fallback,
        coalesce(sum(cost_usd), 0) AS cost_usd,
        coalesce(sum(baseline_cost_usd), 0) AS baseline_cost_usd,
        percentile_cont(0.5) WITHIN GROUP (ORDER BY latency_ms) FILTER (WHERE status = 'ok') AS p50,
        percentile_cont(0.95) WITHIN GROUP (ORDER BY latency_ms) FILTER (WHERE status = 'ok') AS p95
      FROM requests WHERE ${SINCE}`,
      params,
    },
    byTier: {
      text: `SELECT tier, count(*) AS requests, coalesce(sum(cost_usd), 0) AS cost_usd
      FROM requests WHERE ${SINCE} AND status = 'ok' GROUP BY tier ORDER BY tier`,
      params,
    },
    byProvider: {
      text: `SELECT provider, count(*) AS requests
      FROM requests WHERE ${SINCE} AND status = 'ok' GROUP BY provider ORDER BY requests DESC`,
      params,
    },
    daily: {
      text: `SELECT to_char(date_trunc('day', created_at AT TIME ZONE 'UTC'), 'YYYY-MM-DD') AS day,
        count(*) AS requests,
        coalesce(sum(cost_usd), 0) AS cost_usd,
        coalesce(sum(baseline_cost_usd), 0) AS baseline_cost_usd
      FROM requests WHERE ${SINCE} GROUP BY 1 ORDER BY 1`,
      params,
    },
  };
}

// Postgres returns bigint and numeric columns as strings.
const num = (value: unknown) => Number(value ?? 0);
const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 1000) / 10 : 0);
type Row = Record<string, unknown>;

export function shapeStats(
  days: number,
  rows: { totals: Row[]; byTier: Row[]; byProvider: Row[]; daily: Row[] },
): StatsResponse {
  const t = rows.totals[0] ?? {};
  const requests = num(t.requests);
  const cost = num(t.cost_usd);
  const baseline = num(t.baseline_cost_usd);
  return {
    days,
    totals: {
      requests,
      ok: num(t.ok),
      errors: num(t.errors),
      cheap_pct: pct(num(t.cheap), num(t.ok)),
      cache_hit_pct: pct(num(t.cache_hits), requests),
      fallback_pct: pct(num(t.with_fallback), requests),
      cost_usd: cost,
      baseline_cost_usd: baseline,
      savings_pct: baseline > 0 ? pct(baseline - cost, baseline) : 0,
    },
    by_tier: rows.byTier.map((r) => ({ tier: String(r.tier), requests: num(r.requests), cost_usd: num(r.cost_usd) })),
    by_provider: rows.byProvider.map((r) => ({ provider: String(r.provider), requests: num(r.requests) })),
    daily: rows.daily.map((r) => ({
      day: String(r.day),
      requests: num(r.requests),
      cost_usd: num(r.cost_usd),
      baseline_cost_usd: num(r.baseline_cost_usd),
    })),
    latency: {
      p50: t.p50 == null ? null : Math.round(num(t.p50)),
      p95: t.p95 == null ? null : Math.round(num(t.p95)),
    },
  };
}

export async function getStats(db: Query, days: number): Promise<StatsResponse> {
  const q = buildStatsQueries(days);
  const [totals, byTier, byProvider, daily] = await Promise.all(
    [q.totals, q.byTier, q.byProvider, q.daily].map(({ text, params }) => db(text, params)),
  );
  return shapeStats(days, { totals, byTier, byProvider, daily });
}
