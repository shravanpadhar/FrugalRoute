// Fails when a model in config/models.json has no complete entry in config/prices.json.
import { readFileSync } from "node:fs";

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const models = read("../config/models.json");
const prices = read("../config/prices.json");

const problems = [];
if (!/^\d{4}-\d{2}-\d{2}$/.test(prices.checked_on ?? "")) problems.push("prices.json: checked_on is missing");

for (const [tier, { chain }] of Object.entries(models.tiers)) {
  for (const { provider, model } of chain) {
    const key = `${provider}:${model}`;
    const entry = prices.per_million_tokens[key];
    if (!entry) {
      problems.push(`${tier}: no price for ${key}`);
      continue;
    }
    for (const field of ["input", "output"]) {
      if (typeof entry[field] !== "number" || entry[field] < 0) problems.push(`${key}: ${field} is ${entry[field]}`);
    }
    if (!entry.source_url) problems.push(`${key}: source_url is missing`);
  }
}

if (problems.length) {
  console.error("Price check failed:\n  " + problems.join("\n  "));
  process.exit(1);
}
console.log(`Price check passed (checked on ${prices.checked_on}).`);
