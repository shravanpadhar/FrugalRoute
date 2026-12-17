// Feature extraction for the difficulty router. This MUST match the Python in
// notebooks/03_train_router_and_eval.ipynb; tests/router.parity.test.ts checks it.

export const DENSE_FEATURE_NAMES = [
  "char_len",
  "word_count",
  "digits",
  "math_symbols",
  "has_options",
  "num_options",
  "q_why",
  "q_how",
  "q_explain",
  "q_prove",
  "q_calculate",
  "has_code",
  "sentences",
] as const;

export function tokenize(text: string, regex: string): string[] {
  return text.toLowerCase().match(new RegExp(regex, "g")) ?? [];
}

export function ngrams(tokens: string[], [min, max]: [number, number]): string[] {
  const out: string[] = [];
  for (let n = min; n <= max; n++) {
    for (let i = 0; i + n <= tokens.length; i++) out.push(tokens.slice(i, i + n).join(" "));
  }
  return out;
}

export function denseFeatures(text: string): number[] {
  const words = text.split(/[ \t\n\r\f\v]+/).filter(Boolean);
  const tokens = new Set(tokenize(text, "[a-z0-9]+"));
  const count = (re: RegExp) => text.match(re)?.length ?? 0;
  const options = text.split("\n").filter((line) => /^[ \t]*\(?[A-J]\)/.test(line)).length;
  const sentences = count(/[.!?]+(?=[ \t\n\r\f\v]|$)/g);

  return [
    Math.log1p([...text].length), // code points, like Python's len()
    Math.log1p(words.length),
    count(/[0-9]/g),
    count(/[+\-*/=^%]/g),
    options > 0 ? 1 : 0,
    options,
    tokens.has("why") ? 1 : 0,
    tokens.has("how") ? 1 : 0,
    tokens.has("explain") ? 1 : 0,
    tokens.has("prove") ? 1 : 0,
    tokens.has("calculate") ? 1 : 0,
    text.includes("`") || text.includes("def ") || text.includes("function") ? 1 : 0,
    text.length > 0 ? Math.max(1, sentences) : 0,
  ];
}

/** TF-IDF as sklearn computes it: sublinear tf, times idf, then L2 normalisation. */
export function tfidf(
  text: string,
  model: { tokenizer_regex: string; ngram_range: [number, number]; idf: number[] },
  vocab: Map<string, number>,
): Map<number, number> {
  const counts = new Map<number, number>();
  for (const gram of ngrams(tokenize(text, model.tokenizer_regex), model.ngram_range)) {
    const index = vocab.get(gram);
    if (index !== undefined) counts.set(index, (counts.get(index) ?? 0) + 1);
  }
  const values = new Map<number, number>();
  let squares = 0;
  for (const [index, tf] of counts) {
    const value = (1 + Math.log(tf)) * model.idf[index];
    values.set(index, value);
    squares += value * value;
  }
  const norm = Math.sqrt(squares);
  if (norm > 0) for (const [index, value] of values) values.set(index, value / norm);
  return values;
}
