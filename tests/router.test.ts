import { describe, expect, it } from "vitest";
import fixtureWeights from "./fixtures/synthetic_weights.json";
import { createRouter, HEURISTIC_VERSION } from "@/lib/router";

const heuristic = createRouter({ version: "untrained" });
const strong = (text: string) => heuristic.score(text).p_hard >= heuristic.threshold;

describe("heuristic router (used until a trained one is committed)", () => {
  it("is labelled as a heuristic", () => expect(heuristic.version).toBe(HEURISTIC_VERSION));

  it.each(["What is the capital of Australia?", "Convert 12 miles to km."])("sends %s to cheap", (text) => {
    expect(strong(text)).toBe(false);
  });

  it.each([
    "A train leaves at 3:40 pm at 72 km/h; another leaves the same station at 4:10 pm at 90 km/h. When does the second catch up?",
    "Explain why the halting problem is undecidable, in 5 lines.",
  ])("sends %s to strong", (text) => {
    expect(strong(text)).toBe(true);
  });
});

describe("trained router", () => {
  it("reports the largest contributions first", () => {
    const { top_features } = createRouter(fixtureWeights).score("Explain why the river engine moves 4 cells.");
    const sizes = top_features.map((f) => Math.abs(f.contribution));
    expect(top_features.length).toBeGreaterThan(0);
    expect(sizes).toEqual([...sizes].sort((a, b) => b - a));
  });

  it("rejects weights whose sizes do not match", () => {
    expect(() => createRouter({ ...fixtureWeights, coef: [1] })).toThrow(/coef length/);
  });
});
