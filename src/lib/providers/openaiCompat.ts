import "server-only";
import OpenAI from "openai";
import { getEnv } from "../env";
import { ProviderError, type CallModel, type ProviderErrorKind } from "./types";
import type { ProviderName } from "@/types";

const BASE_URL: Record<ProviderName, string> = {
  groq: "https://api.groq.com/openai/v1",
  gemini: "https://generativelanguage.googleapis.com/v1beta/openai/",
  openrouter: "https://openrouter.ai/api/v1",
};

export function apiKey(provider: ProviderName): string | undefined {
  const env = getEnv();
  return { groq: env.GROQ_API_KEY, gemini: env.GEMINI_API_KEY, openrouter: env.OPENROUTER_API_KEY }[provider];
}

function client(provider: ProviderName, key: string) {
  const site = getEnv().NEXT_PUBLIC_SITE_URL;
  return new OpenAI({
    apiKey: key,
    baseURL: BASE_URL[provider],
    maxRetries: 0, // retries are decided by the fallback chain
    defaultHeaders:
      provider === "openrouter"
        ? { "X-Title": "FrugalRoute", ...(site ? { "HTTP-Referer": site } : {}) }
        : undefined,
  });
}

/** Map anything the SDK throws to one of the kinds the chain knows how to handle. */
export function toProviderError(error: unknown, provider: ProviderName, timedOut: boolean): ProviderError {
  const make = (kind: ProviderErrorKind, message: string, retryAfter?: number) =>
    new ProviderError(kind, provider, message, retryAfter);

  if (timedOut || error instanceof OpenAI.APIConnectionTimeoutError) return make("timeout", "timed out");
  if (!(error instanceof OpenAI.APIError) || error.status === undefined) {
    return make("server", "network error");
  }
  const { status } = error;
  const message = error.message.slice(0, 300);
  if (status === 429 || status === 413) {
    const retryAfter = Number(error.headers?.get("retry-after"));
    return make("rate_limit", message, Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : undefined);
  }
  if (status === 404 || /decommissioned|model[_ ]not[_ ]found|does not exist/i.test(message)) {
    return make("decommissioned", message);
  }
  // Gemini answers 400 (not 401) for a bad key.
  if (status === 401 || status === 402 || status === 403 || /api[_ ]?key/i.test(message)) {
    return make("auth", `HTTP ${status}`);
  }
  if (status === 408) return make("timeout", message);
  if (status === 400 || status === 422) return make("bad_request", message);
  return make("server", `HTTP ${status}`);
}

export const callModel: CallModel = async ({ provider, model, params, messages, maxTokens, temperature, timeoutMs }) => {
  const key = apiKey(provider);
  if (!key) throw new ProviderError("auth", provider, "API key is not set");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const body = {
      model,
      messages,
      temperature,
      // Groq's reasoning models use the newer name for the output limit.
      ...(provider === "groq" ? { max_completion_tokens: maxTokens } : { max_tokens: maxTokens }),
      ...params,
    } as OpenAI.Chat.ChatCompletionCreateParamsNonStreaming;

    const { data, response } = await client(provider, key)
      .chat.completions.create(body, { signal: controller.signal })
      .withResponse();

    // OpenRouter can answer 200 with an error object and no choices.
    const text = data.choices?.[0]?.message?.content?.trim();
    if (!text) throw new ProviderError("server", provider, "empty answer");

    const usage = data.usage;
    const estimated = usage?.prompt_tokens === undefined || usage?.completion_tokens === undefined;
    const estimate = (value: string) => Math.ceil(value.length / 4);
    const inputTokens = usage?.prompt_tokens ?? estimate(messages.map((m) => m.content).join("\n"));
    // Some providers leave hidden reasoning tokens out of completion_tokens but count them in the total.
    const outputTokens = Math.max(usage?.completion_tokens ?? estimate(text), (usage?.total_tokens ?? 0) - inputTokens);

    return {
      text,
      inputTokens,
      outputTokens,
      tokensEstimated: estimated,
      rawHeaders: Object.fromEntries(response.headers.entries()),
    };
  } catch (error) {
    if (error instanceof ProviderError) throw error;
    throw toProviderError(error, provider, controller.signal.aborted);
  } finally {
    clearTimeout(timer);
  }
};
