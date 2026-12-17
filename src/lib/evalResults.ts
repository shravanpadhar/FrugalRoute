import file from "../../data/eval_results.json";

export interface Baseline {
  name: string;
  accuracy: number;
  accuracy_drop_pp: number;
  cost_per_1k_usd: number;
  cost_saving_pct: number;
  strong_pct: number;
}

export interface EvalResults {
  generated_at: string;
  router_version: string;
  models: { cheap: string; strong: string };
  prices_checked_on: string;
  n_total: number;
  n_train: number;
  n_val: number;
  n_test: number;
  parse_fallbacks: Record<string, number>;
  chosen_threshold: number;
  target: { cost_saving_pct: number; max_accuracy_drop_pp: number };
  target_met: boolean;
  headline: {
    cost_saving_pct: number;
    accuracy_drop_pp: number;
    accuracy_drop_ci95_pp: [number, number];
    router_accuracy: number;
    strong_accuracy: number;
    strong_pct: number;
  };
  baselines: Baseline[];
  curve: (Omit<Baseline, "name"> & { threshold: number })[];
  per_source: {
    source: string;
    n: number;
    router_accuracy: number;
    strong_accuracy: number;
    cheap_accuracy: number;
    cost_saving_pct: number;
    strong_pct: number;
  }[];
}

/** null until data/eval_results.json is replaced with the output of notebook 03. */
export const evalResults: EvalResults | null = "headline" in file ? (file as unknown as EvalResults) : null;

export function headline(results: EvalResults) {
  const { cost_saving_pct, accuracy_drop_pp } = results.headline;
  const sign = accuracy_drop_pp > 0 ? "−" : "+";
  const change = `${sign}${Math.abs(accuracy_drop_pp).toFixed(1)}`;
  return `${cost_saving_pct.toFixed(0)}% cheaper, ${change} pp accuracy on ${results.n_test} test questions`;
}
