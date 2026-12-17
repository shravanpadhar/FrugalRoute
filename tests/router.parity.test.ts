import { describe, expect, it } from "vitest";
import parity from "../router/parity_samples.json";
import weights from "../router/router_weights.json";
import fixtureParity from "./fixtures/synthetic_parity.json";
import fixtureWeights from "./fixtures/synthetic_weights.json";
import { createRouter } from "@/lib/router";

// The fixture was produced by running notebook 03 on synthetic data, so it checks the
// TypeScript port against scikit-learn even before the real router is trained.
const cases = [
  { name: "synthetic fixture", weights: fixtureWeights as unknown, samples: fixtureParity },
  { name: "exported router", weights: weights as unknown, samples: parity as typeof fixtureParity },
];

describe.each(cases)("parity with Python: $name", ({ weights, samples }) => {
  it.skipIf(samples.length === 0)("reproduces every p_hard within 1e-6", () => {
    const router = createRouter(weights);
    expect(samples.length).toBe(50);
    for (const { text, p_hard } of samples) {
      expect(Math.abs(router.score(text).p_hard - p_hard), text.slice(0, 60)).toBeLessThan(1e-6);
    }
  });
});

it("has parity samples whenever a trained router is committed", () => {
  if ("coef" in weights) expect(parity.length).toBe(50);
});
