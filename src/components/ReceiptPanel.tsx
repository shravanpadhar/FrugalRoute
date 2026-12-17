import { DifficultyMeter } from "./DifficultyMeter";
import { TierBadge } from "./TierBadge";
import { count, millis, percent, PROVIDER_NAMES, usd } from "@/lib/format";
import type { Receipt } from "@/types";

export function ReceiptPanel({ receipt: r }: { receipt: Receipt }) {
  const rows: [string, string][] = [
    ["Provider", PROVIDER_NAMES[r.provider] ?? r.provider],
    ["Model", r.model],
    ["Cache", r.cache_hit ? "Hit" : "Miss"],
    ["Fallbacks used", String(r.fallbacks_used)],
    ["Latency", millis(r.latency_ms)],
    ["Tokens in / out", `${count(r.input_tokens)} / ${count(r.output_tokens)}${r.tokens_estimated ? " (estimated)" : ""}`],
    ["Shadow cost", usd(r.cost_usd)],
    ["Always-strong cost", usd(r.baseline_cost_usd)],
    ["Saved", percent(r.savings_pct)],
    ["Router", r.router_version],
  ];

  return (
    <details open className="card">
      <summary className="flex min-h-11 cursor-pointer flex-wrap items-center justify-between gap-2 font-semibold">
        Receipt
        <span className="flex gap-2">
          {r.cache_hit && <TierBadge kind="cached" />}
          <TierBadge kind={r.tier} />
        </span>
      </summary>
      <div className="mt-3 space-y-3">
        <DifficultyMeter value={r.p_hard} threshold={r.threshold} />
        {r.forced && <p className="text-sm text-muted">Tier chosen by you, not by the router.</p>}
        <dl className="divide-y divide-border text-sm">
          {rows.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-4 py-2">
              <dt className="text-muted">{label}</dt>
              <dd className="numeric text-right break-all">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="text-xs text-muted">
          Shadow cost is tokens × published paid prices. The demo itself runs on free tiers.
        </p>
      </div>
    </details>
  );
}
