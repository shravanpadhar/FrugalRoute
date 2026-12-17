import weightsFile from "../../router/router_weights.json";
import { denseFeatures, tfidf } from "./features";
import type { Tier, TopFeature } from "@/types";

export interface RouterWeights {
  version: string;
  tokenizer_regex: string;
  ngram_range: [number, number];
  vocab: Record<string, number>;
  idf: number[];
  dense_feature_names: string[];
  dense_mean: number[];
  dense_std: number[];
  coef: number[];
  intercept: number;
  threshold: number;
  trained_on?: string;
  n_train?: number;
}

export interface Prediction {
  p_hard: number;
  tier: Tier;
  threshold: number;
  router_version: string;
  top_features: TopFeature[];
}

const TOP = 6;
export const HEURISTIC_VERSION = "heuristic-v1";

const isTrained = (w: unknown): w is RouterWeights => Array.isArray((w as RouterWeights).coef);

/** Stand-in used until router_weights.json is exported from Kaggle notebook 03. */
function heuristic(text: string): { p_hard: number; top_features: TopFeature[] } {
  const rules: [string, number, boolean][] = [
    ["long prompt (over 300 characters)", 0.45, text.length > 300],
    ["asks to explain, prove or reason", 0.45, /\b(explain|prove|why|derive|analy[sz]e)\b/i.test(text)],
    [
      "maths or a multi-number problem",
      0.45,
      (text.match(/\d+(\.\d+)?/g)?.length ?? 0) >= 3 ||
        /\b(solve|calculate|equation|integral|derivative|probability)\b/i.test(text),
    ],
    ["contains code", 0.3, /```|\bdef |\bfunction\b/.test(text)],
  ];
  const fired = rules.filter(([, , hit]) => hit).map(([name, contribution]) => ({ name, contribution }));
  const score = fired.reduce((sum, f) => sum + f.contribution, 0.15);
  return { p_hard: Math.min(0.95, score), top_features: fired };
}

export function createRouter(weights: unknown) {
  if (!isTrained(weights)) {
    return {
      version: HEURISTIC_VERSION,
      threshold: 0.5,
      score: heuristic,
    };
  }

  const vocab = new Map(Object.entries(weights.vocab));
  const terms = new Map([...vocab].map(([term, index]) => [index, term]));
  const size = weights.idf.length;
  if (weights.coef.length !== size + weights.dense_mean.length) {
    throw new Error("router_weights.json: coef length does not match vocabulary plus dense features");
  }

  return {
    version: weights.version,
    threshold: weights.threshold,
    score(text: string) {
      const contributions: TopFeature[] = [];
      let logit = weights.intercept;
      for (const [index, value] of tfidf(text, weights, vocab)) {
        const contribution = weights.coef[index] * value;
        logit += contribution;
        contributions.push({ name: `"${terms.get(index)}"`, contribution });
      }
      denseFeatures(text).forEach((raw, i) => {
        const value = (raw - weights.dense_mean[i]) / (weights.dense_std[i] || 1);
        const contribution = weights.coef[size + i] * value;
        logit += contribution;
        contributions.push({ name: weights.dense_feature_names[i], contribution });
      });
      contributions.sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution));
      return { p_hard: 1 / (1 + Math.exp(-logit)), top_features: contributions.slice(0, TOP) };
    },
  };
}

const router = createRouter(weightsFile);

export const ROUTER_VERSION = router.version;

export function predict(prompt: string, thresholdOverride?: number): Prediction {
  const threshold = thresholdOverride ?? router.threshold;
  const { p_hard, top_features } = router.score(prompt);
  return {
    p_hard,
    top_features,
    threshold,
    tier: p_hard >= threshold ? "strong" : "cheap",
    router_version: router.version,
  };
}
