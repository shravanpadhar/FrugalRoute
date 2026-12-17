// A fixed locale keeps server and client output identical.
export const usd = (value: number) =>
  value === 0 ? "$0" : `$${value.toFixed(value < 0.01 ? 6 : value < 1 ? 4 : 2)}`;

export const percent = (value: number, digits = 1) => `${value.toFixed(digits)}%`;

export const count = (value: number) => value.toLocaleString("en-US");

export const millis = (value: number | null) =>
  value === null ? "–" : value < 1000 ? `${value} ms` : `${(value / 1000).toFixed(1)} s`;

export const PROVIDER_NAMES: Record<string, string> = {
  groq: "Groq",
  gemini: "Gemini",
  openrouter: "OpenRouter",
  cache: "Cache",
};
