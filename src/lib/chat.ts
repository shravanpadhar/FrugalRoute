import "server-only";
import { after } from "next/server";
import { getCached, setCached } from "./cache";
import { createCircuitBreaker } from "./circuit";
import { LIVE_SYSTEM_PROMPT, LIVE_TEMPERATURE, modelKey, tiers } from "./config";
import { baselineCostUsd, costUsd, savingsPct } from "./cost";
import { getEnv } from "./env";
import { getStore } from "./kv";
import { logRequest, type LogRow } from "./log";
import { promptHash } from "./normalize";
import { runChain } from "./providers/chain";
import { apiKey, callModel } from "./providers/openaiCompat";
import { predict } from "./router";
import type { ChatResponse, Tier } from "@/types";

/** Write the log after the response is sent, so a slow database never delays an answer. */
async function record(row: LogRow) {
  try {
    after(() => logRequest(row));
  } catch {
    await logRequest(row); // outside a request scope (tests)
  }
}

export async function answer(prompt: string, forceTier?: Tier): Promise<ChatResponse> {
  const started = Date.now();
  const route = predict(prompt, getEnv().ROUTER_THRESHOLD);
  const tier = forceTier ?? route.tier;
  const hash = promptHash(prompt, route.router_version, tier);
  const forced = forceTier !== undefined;

  const base = {
    p_hard: route.p_hard,
    threshold: route.threshold,
    forced,
    router_version: route.router_version,
  };
  const row = {
    prompt_hash: hash,
    prompt_chars: prompt.length,
    router_version: route.router_version,
    forced,
  };

  const cached = await getCached(hash);
  if (cached) {
    const latency_ms = Date.now() - started;
    const baseline = baselineCostUsd(cached.input_tokens, cached.output_tokens);
    await record({
      ...row,
      p_hard: null,
      tier: cached.tier,
      provider: "cache",
      model: cached.model,
      cache_hit: true,
      fallbacks_used: 0,
      latency_ms,
      input_tokens: cached.input_tokens,
      output_tokens: cached.output_tokens,
      cost_usd: 0,
      baseline_cost_usd: baseline,
      status: "ok",
      error_code: null,
    });
    return {
      answer: cached.answer,
      receipt: {
        ...base,
        tier: cached.tier,
        provider: cached.provider,
        model: cached.model,
        cache_hit: true,
        escalated: false,
        fallbacks_used: 0,
        skipped: [],
        latency_ms,
        input_tokens: cached.input_tokens,
        output_tokens: cached.output_tokens,
        tokens_estimated: false,
        cost_usd: 0,
        baseline_cost_usd: baseline,
        savings_pct: savingsPct(0, baseline),
      },
    };
  }

  try {
    const run = await runChain(
      tier,
      tiers,
      {
        messages: [
          { role: "system", content: LIVE_SYSTEM_PROMPT },
          { role: "user", content: prompt },
        ],
        temperature: LIVE_TEMPERATURE,
      },
      { call: callModel, breaker: createCircuitBreaker(getStore()), hasKey: (p) => Boolean(apiKey(p)) },
    );
    const { text, inputTokens, outputTokens, tokensEstimated } = run.result;
    const { provider, model } = run.entry;
    const cost = costUsd(modelKey(run.entry), inputTokens, outputTokens);
    const baseline = baselineCostUsd(inputTokens, outputTokens);
    const latency_ms = Date.now() - started;

    await setCached(hash, {
      answer: text,
      tier: run.tier,
      provider,
      model,
      input_tokens: inputTokens,
      output_tokens: outputTokens,
    });
    await record({
      ...row,
      p_hard: route.p_hard,
      tier: run.tier,
      provider,
      model,
      cache_hit: false,
      fallbacks_used: run.fallbacksUsed,
      latency_ms,
      input_tokens: inputTokens,
      output_tokens: outputTokens,
      cost_usd: cost,
      baseline_cost_usd: baseline,
      status: "ok",
      error_code: null,
    });

    return {
      answer: text,
      receipt: {
        ...base,
        tier: run.tier,
        provider,
        model,
        cache_hit: false,
        escalated: run.escalated,
        fallbacks_used: run.fallbacksUsed,
        skipped: run.attempts
          .filter((a) => a.outcome !== "ok" && a.outcome !== "no_key")
          .map((a) => ({ provider: a.provider, reason: a.outcome })),
        latency_ms,
        input_tokens: inputTokens,
        output_tokens: outputTokens,
        tokens_estimated: tokensEstimated,
        cost_usd: cost,
        baseline_cost_usd: baseline,
        savings_pct: savingsPct(cost, baseline),
      },
    };
  } catch (error) {
    await record({
      ...row,
      p_hard: route.p_hard,
      tier,
      provider: null,
      model: null,
      cache_hit: false,
      fallbacks_used: 0,
      latency_ms: Date.now() - started,
      input_tokens: 0,
      output_tokens: 0,
      cost_usd: 0,
      baseline_cost_usd: 0,
      status: "error",
      error_code: (error as Error).constructor.name,
    });
    throw error;
  }
}
