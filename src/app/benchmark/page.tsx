import type { Metadata } from "next";
import { BaselineTable } from "@/components/BaselineTable";
import { CostQualityChart } from "@/components/CostQualityChart";
import { EmptyState } from "@/components/EmptyState";
import { StatCard } from "@/components/StatCard";
import { evalResults, headline } from "@/lib/evalResults";
import { REPO_URL } from "@/lib/site";

export const metadata: Metadata = { title: "Benchmark" };

const SOURCES: Record<string, string> = { arc_easy: "ARC-Easy", gsm8k: "GSM8K", mmlu_pro: "MMLU-Pro" };

export default function BenchmarkPage() {
  const results = evalResults;
  return (
    <>
      <h1 className="text-2xl font-bold">Benchmark</h1>
      <p className="mt-1 mb-6 text-muted">
        Offline results on questions with known answers, scored by exact match. No model judges another model.
      </p>
      {!results ? (
        <EmptyState title="Benchmark not run yet">
          Run the three notebooks on Kaggle and copy <code>eval_results.json</code> into <code>data/</code>.
        </EmptyState>
      ) : (
        <div className="space-y-4">
          <div className="card">
            <p className="text-xl font-bold">{headline(results)}</p>
            <p className="mt-1 text-sm text-muted">
              Target: at least {results.target.cost_saving_pct}% cheaper with under{" "}
              {results.target.max_accuracy_drop_pp} pp accuracy drop.{" "}
              <strong className="text-text">{results.target_met ? "Met." : "Not met."}</strong> 95% interval for the
              drop: {results.headline.accuracy_drop_ci95_pp.map((v) => v.toFixed(1)).join(" to ")} pp.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <StatCard label="Cost saving" value={`${results.headline.cost_saving_pct.toFixed(1)}%`} tone="text-cheap" />
            <StatCard label="Accuracy drop" value={`${results.headline.accuracy_drop_pp.toFixed(1)} pp`} />
            <StatCard label="Chosen threshold" value={results.chosen_threshold.toFixed(2)} note="Picked on validation" />
            <StatCard label="Test questions" value={String(results.n_test)} note={`${results.n_train} train · ${results.n_val} validation`} />
          </div>
          <CostQualityChart results={results} />
          <BaselineTable rows={results.baselines} />
          <section className="card">
            <h2 className="font-semibold">By dataset</h2>
            <div className="mt-3 overflow-x-auto" tabIndex={0} role="region" aria-label="Results by dataset">
              <table className="w-full min-w-lg text-sm">
                <thead>
                  <tr className="border-b border-border text-left">
                    {["Dataset", "Questions", "Cheap", "Strong", "Router", "Saving"].map((h, i) => (
                      <th key={h} scope="col" className={`py-2 pr-4 ${i ? "text-right" : ""}`}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {results.per_source.map((s) => (
                    <tr key={s.source} className="border-b border-border">
                      <th scope="row" className="py-2 pr-4 text-left font-normal">{SOURCES[s.source] ?? s.source}</th>
                      <td className="numeric py-2 pr-4 text-right">{s.n}</td>
                      <td className="numeric py-2 pr-4 text-right">{(s.cheap_accuracy * 100).toFixed(1)}%</td>
                      <td className="numeric py-2 pr-4 text-right">{(s.strong_accuracy * 100).toFixed(1)}%</td>
                      <td className="numeric py-2 pr-4 text-right">{(s.router_accuracy * 100).toFixed(1)}%</td>
                      <td className="numeric py-2 pr-4 text-right">{s.cost_saving_pct.toFixed(1)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <section className="card text-sm">
            <h2 className="text-base font-semibold">Method</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>Cheap model: {results.models.cheap}. Strong model: {results.models.strong}.</li>
              <li>60/20/20 split by dataset, seed 42. The threshold was chosen on validation only.</li>
              <li>Cost is measured tokens × paid prices checked on {results.prices_checked_on}.</li>
              <li>Run on {results.generated_at.slice(0, 10)}, router {results.router_version}.</li>
              {REPO_URL && (
                <li>
                  <a className="underline" href={`${REPO_URL}/tree/main/notebooks`}>Kaggle notebooks</a>
                </li>
              )}
            </ul>
          </section>
        </div>
      )}
    </>
  );
}
