import { createHash } from "node:crypto";

// Control and zero-width characters, keeping tab (9) and newline (10).
const CONTROL_CHARS = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F​‎‏‪-‮⁦-⁩﻿]/g;

/** Clean a prompt before it is measured, routed or sent to a provider. */
export function sanitize(prompt: string): string {
  return prompt.replace(/\r\n?/g, "\n").replace(CONTROL_CHARS, "").trim();
}

/** Canonical form used only for the cache key. The model still receives the sanitized text. */
export function normalizeForHash(prompt: string): string {
  return sanitize(prompt).replace(/\s+/g, " ").toLowerCase();
}

export const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

export function promptHash(prompt: string, routerVersion: string, tier: string): string {
  return sha256([normalizeForHash(prompt), routerVersion, tier].join("\u0000"));
}
