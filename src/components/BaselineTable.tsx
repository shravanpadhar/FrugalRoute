import { usd } from "@/lib/format";
import type { Baseline } from "@/lib/evalResults";

export function BaselineTable({ rows }: { rows: Baseline[] }) {
  return (
    <section className="card">
      <h2 className="font-semibold">Baselines on the test split</h2>
      <div className="mt-3 overflow-x-auto" tabIndex={0} role="region" aria-label="Baseline results">
        <table className="w-full min-w-xl text-sm">
          <thead>
            <tr className="border-b border-border text-left">
              <th scope="col" className="py-2 pr-4">Strategy</th>
              <th scope="col" className="py-2 pr-4 text-right">Accuracy</th>
              <th scope="col" className="py-2 pr-4 text-right">Drop (pp)</th>
              <th scope="col" className="py-2 pr-4 text-right">Cost per 1k</th>
              <th scope="col" className="py-2 pr-4 text-right">Saving</th>
              <th scope="col" className="py-2 text-right">Strong share</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.name} className={`border-b border-border ${r.name === "FrugalRoute" ? "font-bold" : ""}`}>
                <th scope="row" className="py-2 pr-4 text-left font-[inherit]">{r.name}</th>
                <td className="numeric py-2 pr-4 text-right">{(r.accuracy * 100).toFixed(1)}%</td>
                <td className="numeric py-2 pr-4 text-right">{r.accuracy_drop_pp.toFixed(1)}</td>
                <td className="numeric py-2 pr-4 text-right">{usd(r.cost_per_1k_usd)}</td>
                <td className="numeric py-2 pr-4 text-right">{r.cost_saving_pct.toFixed(1)}%</td>
                <td className="numeric py-2 text-right">{r.strong_pct.toFixed(0)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-muted">
        A negative drop means more accurate than always strong. The oracle uses the answers to route, so no real router
        can reach it.
      </p>
    </section>
  );
}
