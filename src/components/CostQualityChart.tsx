"use client";

import { useState } from "react";
import { CartesianGrid, LabelList, type LabelProps, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis } from "recharts";
import { usd } from "@/lib/format";
import type { Baseline, EvalResults } from "@/lib/evalResults";

// Only the reference points are labelled on the chart; the others sit too close together.
const LABELLED = new Set(["Always cheap", "Always strong", "FrugalRoute", "Oracle"]);

type Point = { name: string; label: string; cost: number; accuracy: number };

const point = (b: Omit<Baseline, "name">, name: string): Point => ({
  name,
  label: LABELLED.has(name) ? name : "",
  cost: b.cost_per_1k_usd,
  accuracy: b.accuracy * 100,
});

/** A single-line label; the built-in one wraps to the width of the dot. */
const pointLabel = (dy: number) =>
  function PointLabel({ x, y, width, value }: LabelProps) {
    return (
      <text x={Number(x) + Number(width) / 2} y={Number(y) + dy} textAnchor="middle" fontSize={12} fill="var(--text)">
        {value}
      </text>
    );
  };

function PointTooltip({ active, payload }: { active?: boolean; payload?: { payload: Point }[] }) {
  const p = payload?.[0]?.payload;
  if (!active || !p) return null;
  return (
    <div className="card p-2 text-sm">
      <p className="font-semibold">{p.name}</p>
      <p className="numeric">{p.accuracy.toFixed(1)}% accurate</p>
      <p className="numeric">{usd(p.cost)} per 1k questions</p>
    </div>
  );
}

export function CostQualityChart({ results }: { results: EvalResults }) {
  const [table, setTable] = useState(false);
  const curve = results.curve.map((c) => point(c, `Threshold ${c.threshold.toFixed(2)}`));
  const chosen = results.baselines.filter((b) => b.name === "FrugalRoute").map((b) => point(b, b.name));
  const others = results.baselines.filter((b) => b.name !== "FrugalRoute").map((b) => point(b, b.name));
  const h = results.headline;

  return (
    <section className="card">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">Cost against quality</h2>
        <button type="button" className="btn text-sm" aria-pressed={table} onClick={() => setTable(!table)}>
          {table ? "View as chart" : "View as table"}
        </button>
      </div>
      <p className="mt-1 text-sm text-muted">
        Higher and further left is better. At threshold {results.chosen_threshold.toFixed(2)} the router sends{" "}
        {h.strong_pct.toFixed(0)}% of test questions to the strong model and answers{" "}
        {(h.router_accuracy * 100).toFixed(1)}% correctly, against {(h.strong_accuracy * 100).toFixed(1)}% for always
        strong.
      </p>
      {table ? (
        <div className="mt-3 max-h-80 overflow-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left">
                <th className="py-2 pr-4">Threshold</th>
                <th className="py-2 pr-4 text-right">Accuracy</th>
                <th className="py-2 pr-4 text-right">Cost per 1k</th>
                <th className="py-2 text-right">Strong share</th>
              </tr>
            </thead>
            <tbody className="numeric">
              {results.curve.map((c) => (
                <tr key={c.threshold} className="border-b border-border">
                  <td className="py-1 pr-4">{c.threshold.toFixed(2)}</td>
                  <td className="py-1 pr-4 text-right">{(c.accuracy * 100).toFixed(1)}%</td>
                  <td className="py-1 pr-4 text-right">{usd(c.cost_per_1k_usd)}</td>
                  <td className="py-1 text-right">{c.strong_pct.toFixed(0)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <>
          <ul className="mt-2 flex flex-wrap gap-4 text-sm">
            <li>
              <span aria-hidden="true" className="mr-1 inline-block h-0.5 w-4 bg-strong align-middle" />
              Router threshold sweep
            </li>
            <li>
              <span aria-hidden="true" className="mr-1 inline-block size-3 rounded-full bg-cheap align-middle" />
              FrugalRoute (chosen)
            </li>
            <li>
              <span aria-hidden="true" className="mr-1 inline-block size-2.5 rounded-full bg-muted align-middle" />
              Baselines
            </li>
          </ul>
          <div className="mt-2 h-60 md:h-80" aria-hidden="true">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 20, right: 48, bottom: 20, left: 8 }}>
                <CartesianGrid stroke="var(--border)" />
                <XAxis type="number" dataKey="cost" domain={["auto", "auto"]} tickFormatter={(v: number) => usd(v)} tick={{ fill: "var(--muted)", fontSize: 12 }} stroke="var(--border)" label={{ value: "Cost per 1,000 questions", position: "insideBottom", offset: -12, fill: "var(--muted)", fontSize: 12 }} />
                <YAxis type="number" dataKey="accuracy" domain={["auto", "auto"]} unit="%" width={52} tickFormatter={(v: number) => v.toFixed(0)} tick={{ fill: "var(--muted)", fontSize: 12 }} stroke="var(--border)" />
                <ZAxis range={[64, 64]} />
                <Tooltip content={<PointTooltip />} />
                <Scatter data={curve} line={{ stroke: "var(--mark-strong)", strokeWidth: 2 }} shape={() => <g />} isAnimationActive={false} />
                <Scatter data={others} fill="var(--muted)" isAnimationActive={false}>
                  <LabelList dataKey="label" content={pointLabel(-6)} />
                </Scatter>
                <Scatter data={chosen} fill="var(--mark-cheap)" stroke="var(--surface)" strokeWidth={2} isAnimationActive={false}>
                  <LabelList dataKey="label" content={pointLabel(22)} />
                </Scatter>
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </>
      )}
    </section>
  );
}
