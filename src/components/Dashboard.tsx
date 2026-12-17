"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { DailyCostChart } from "./DailyCostChart";
import { EmptyState } from "./EmptyState";
import { ErrorState } from "./ErrorState";
import { Skeleton } from "./Skeleton";
import { SplitBars } from "./SplitBars";
import { StatCard } from "./StatCard";
import { count, millis, percent, PROVIDER_NAMES, usd } from "@/lib/format";
import type { StatsResponse } from "@/types";

type State =
  | { status: "loading" }
  | { status: "error"; requestsToday: number | null }
  | { status: "ready"; stats: StatsResponse };

async function load(days: number): Promise<State> {
  try {
    const response = await fetch(`/api/stats?days=${days}`);
    const body = await response.json();
    if (!response.ok) return { status: "error", requestsToday: body.requests_today ?? null };
    return { status: "ready", stats: body as StatsResponse };
  } catch {
    return { status: "error", requestsToday: null };
  }
}

export function Dashboard() {
  const [days, setDays] = useState(7);
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    load(days).then((next) => {
      if (current) setState(next);
    });
    return () => {
      current = false;
    };
  }, [days, attempt]);

  const reload = useCallback(() => {
    setState({ status: "loading" });
    setAttempt((n) => n + 1);
  }, []);

  return (
    <div className="space-y-4">
      <label className="flex items-center gap-2 text-sm">
        Period
        <select
          value={days}
          onChange={(event) => {
            setState({ status: "loading" });
            setDays(Number(event.target.value));
          }}
          className="min-h-11 rounded-lg border border-control bg-surface px-2 text-base"
        >
          <option value={1}>Last 24 hours</option>
          <option value={7}>Last 7 days</option>
          <option value={30}>Last 30 days</option>
        </select>
      </label>

      {state.status === "loading" && (
        <div className="space-y-4" aria-busy="true">
          <span className="sr-only">Loading stats</span>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-24" />
            ))}
          </div>
          <Skeleton className="h-72" />
        </div>
      )}

      {state.status === "error" && (
        <>
          <ErrorState title="Couldn't load stats" message="The stats database is not reachable." onRetry={reload} />
          {state.requestsToday !== null && (
            <StatCard label="Requests today" value={count(state.requestsToday)} note="From the rate-limit counter" />
          )}
        </>
      )}

      {state.status === "ready" && <Stats stats={state.stats} />}
    </div>
  );
}

function Stats({ stats }: { stats: StatsResponse }) {
  const t = stats.totals;
  if (t.requests === 0) {
    return (
      <EmptyState title="No requests yet. Try the Playground.">
        <Link href="/" className="underline">
          Go to the Playground
        </Link>
      </EmptyState>
    );
  }
  return (
    <>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
        <StatCard label="Requests" value={count(t.requests)} note={`${t.errors} failed · fallback rate ${percent(t.fallback_pct)}`} />
        <StatCard label="Routed cheap" value={percent(t.cheap_pct)} tone="text-cheap" note="Share of answered requests" />
        <StatCard label="Cache hit rate" value={percent(t.cache_hit_pct)} tone="text-cached" />
        <StatCard label="Shadow spend" value={usd(t.cost_usd)} note={`Always strong: ${usd(t.baseline_cost_usd)}`} />
        <StatCard label="Savings" value={percent(t.savings_pct)} tone="text-cheap" note="Compared with always strong" />
        <StatCard label="Latency p50" value={millis(stats.latency.p50)} note={`p95 ${millis(stats.latency.p95)}`} />
      </div>
      <DailyCostChart daily={stats.daily} />
      <div className="grid gap-4 md:grid-cols-2">
        <SplitBars
          title="Tier split"
          rows={stats.by_tier.map((r) => ({
            label: r.tier === "cheap" ? "Cheap" : "Strong",
            value: r.requests,
            color: r.tier === "cheap" ? "var(--mark-cheap)" : "var(--mark-strong)",
          }))}
        />
        <SplitBars
          title="Provider split"
          rows={stats.by_provider.map((r) => ({
            label: PROVIDER_NAMES[r.provider] ?? r.provider,
            value: r.requests,
            color: "var(--muted)",
          }))}
        />
      </div>
    </>
  );
}
