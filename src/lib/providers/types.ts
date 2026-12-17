import type { ChainEntry, ProviderName } from "@/types";

export interface Message {
  role: "system" | "user";
  content: string;
}

export interface CallArgs extends ChainEntry {
  messages: Message[];
  maxTokens: number;
  temperature: number;
  timeoutMs: number;
}

export interface ModelResult {
  text: string;
  inputTokens: number;
  outputTokens: number;
  tokensEstimated: boolean;
  rawHeaders: Record<string, string>;
}

export type CallModel = (args: CallArgs) => Promise<ModelResult>;

export type ProviderErrorKind = "rate_limit" | "server" | "timeout" | "auth" | "bad_request" | "decommissioned";

export class ProviderError extends Error {
  constructor(
    readonly kind: ProviderErrorKind,
    readonly provider: ProviderName,
    message: string,
    readonly retryAfterSec?: number,
  ) {
    super(message);
    this.name = "ProviderError";
  }
}
