import { describe, expect, it } from "vitest";
import { DENSE_FEATURE_NAMES, denseFeatures, ngrams, tfidf, tokenize } from "@/lib/features";

const byName = (text: string) =>
  Object.fromEntries(denseFeatures(text).map((value, i) => [DENSE_FEATURE_NAMES[i], value]));
const model = { tokenizer_regex: "[a-z0-9]+", ngram_range: [1, 2] as [number, number], idf: [1, 2, 3] };

describe("features", () => {
  it("tokenizes to lowercase letters and digits only", () => {
    expect(tokenize("Hello, World! 3.5km café", model.tokenizer_regex)).toEqual(["hello", "world", "3", "5km", "caf"]);
  });

  it("builds unigrams then bigrams", () => {
    expect(ngrams(["a", "b", "c"], [1, 2])).toEqual(["a", "b", "c", "a b", "b c"]);
  });

  it("is all zeros for an empty string", () => {
    expect(denseFeatures("").every((v) => v === 0)).toBe(true);
    expect(tfidf("", model, new Map([["a", 0]])).size).toBe(0);
  });

  it("counts options, question words, code and maths", () => {
    const f = byName("How do you prove it?\nA) 1+1=2\n  (B) `x`");
    expect(f).toMatchObject({ has_options: 1, num_options: 2, q_how: 1, q_prove: 1, q_why: 0, has_code: 1 });
    expect(f.math_symbols).toBe(2);
    expect(f.sentences).toBe(1);
  });

  it("measures length in code points, like Python", () => {
    expect(byName("😀😀").char_len).toBeCloseTo(Math.log1p(2), 12);
  });

  it("L2-normalises TF-IDF and ignores unknown terms", () => {
    const values = tfidf("cat cat dog zebra", model, new Map([["cat", 0], ["dog", 1], ["cat cat", 2]]));
    const norm = Math.hypot(...values.values());
    expect(norm).toBeCloseTo(1, 12);
    expect(values.size).toBe(3);
  });

  it("copes with very long input", () => {
    expect(denseFeatures("word ".repeat(50_000)).every(Number.isFinite)).toBe(true);
  });
});
