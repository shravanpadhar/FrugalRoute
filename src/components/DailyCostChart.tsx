"use client";

import { useState } from "react";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { usd } from "@/lib/format";
import type { StatsResponse } from "@/types";

export function DailyCostChart({ daily }: { daily: StatsResponse["daily"] }) {
  const [table, setTable] = useState(false);
  const actual = daily.reduce((sum, d) => sum + d.cost_usd, 0);
  const baseline = daily.reduce((sum, d) => sum + d.baseline_cost_usd, 0);

  return (
    <section className="card">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">Daily shadow cost</h2>
        <button type="button" className="btn text-sm" aria-pressed={table} onClick={() => setTable(!table)}>
          {table ? "View as chart" : "View as table"}
        </button>
      </div>
      <p className="mt-1 text-sm text-muted">
        {usd(actual)} spent against {usd(baseline)} if every request had used the strong model.
      </p>
      {table ? (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left">
                <th className="py-2 pr-4">Day (UTC)</th>
                <th className="py-2 pr-4 text-right">Requests</th>
                <th className="py-2 pr-4 text-right">Actual</th>
                <th className="py-2 text-right">Always strong</th>
              </tr>
            </thead>
            <tbody className="numeric">
              {daily.map((d) => (
                <tr key={d.day} className="border-b border-border">
                  <td className="py-2 pr-4">{d.day}</td>
                  <td className="py-2 pr-4 text-right">{d.requests}</td>
                  <td className="py-2 pr-4 text-right">{usd(d.cost_usd)}</td>
                  <td className="py-2 text-right">{usd(d.baseline_cost_usd)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="mt-3 h-60 md:h-72" aria-hidden="true">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={daily} margin={{ top: 8, right: 16, bottom: 0, left: 8 }}>
              <CartesianGrid stroke="var(--border)" vertical={false} />
              <XAxis dataKey="day" tickFormatter={(d: string) => d.slice(5)} tick={{ fill: "var(--muted)", fontSize: 12 }} stroke="var(--border)" />
              <YAxis tickFormatter={(v: number) => usd(v)} width={76} tick={{ fill: "var(--muted)", fontSize: 12 }} stroke="var(--border)" />
              <Tooltip
                formatter={(value) => usd(Number(value))}
                contentStyle={{ background: "var(--surface)", borderColor: "var(--border)", color: "var(--text)" }}
                itemStyle={{ color: "var(--text)" }}
              />
              <Legend formatter={(name: string) => <span style={{ color: "var(--text)" }}>{name}</span>} />
              <Line name="Actual" dataKey="cost_usd" stroke="var(--mark-cheap)" strokeWidth={2} dot={{ r: 4 }} isAnimationActive={false} />
              <Line name="Always strong" dataKey="baseline_cost_usd" stroke="var(--mark-strong)" strokeWidth={2} strokeDasharray="6 4" dot={{ r: 4 }} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
