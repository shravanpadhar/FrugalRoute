import { beforeEach, describe, expect, it, vi } from "vitest";
import { createCircuitBreaker } from "@/lib/circuit";
import { MemoryStore } from "@/lib/kv";
import { AllProvidersFailedError, BadInputError, runChain, type ChainDeps } from "@/lib/providers/chain";
import { ProviderError, type CallArgs, type ModelResult, type ProviderErrorKind } from "@/lib/providers/types";
import type { ProviderName, Tier, TierConfig } from "@/types";

const tier = (name: string): TierConfig => ({
  timeout_ms: 20_000,
  max_tokens: 100,
  chain: (["groq", "gemini", "openrouter"] as const).map((provider) => ({ provider, model: `${name}-${provider}` })),
});
const tiers: Record<Tier, TierConfig> = { cheap: tier("cheap"), strong: tier("strong") };
const request = { messages: [{ role: "user" as const, content: "hi" }], temperature: 0 };

const ok = (headers: Record<string, string> = {}): ModelResult => ({
  text: "fine",
  inputTokens: 1,
  outputTokens: 1,
  tokensEstimated: false,
  rawHeaders: headers,
});

/** Each model name maps to what it does; unlisted models succeed. */
function setup(behaviour: Record<string, ProviderErrorKind[] | ProviderErrorKind> = {}) {
  const calls: string[] = [];
  const store = new MemoryStore();
  const breaker = createCircuitBreaker(store);
  const call = vi.fn(async ({ provider, model }: CallArgs) => {
    calls.push(model);
    const plan = behaviour[model];
    const kind = Array.isArray(plan) ? plan.shift() : plan;
    if (kind) throw new ProviderError(kind, provider, kind, kind === "rate_limit" ? 90 : undefined);
    return ok();
  });
  const deps: ChainDeps = { call, breaker, hasKey: () => true, sleep: async () => {} };
  return { calls, breaker, call, deps, run: (t: Tier = "cheap") => runChain(t, tiers, request, deps) };
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("fallback chain", () => {
  it("uses the first provider when it works", async () => {
    const { run } = setup();
    expect(await run()).toMatchObject({ entry: { provider: "groq" }, fallbacksUsed: 0, tier: "cheap" });
  });

  it("moves on after a 429 and opens that circuit without retrying", async () => {
    const { run, calls, breaker } = setup({ "cheap-groq": "rate_limit" });
    expect(await run()).toMatchObject({ entry: { provider: "gemini" }, fallbacksUsed: 1 });
    expect(calls).toEqual(["cheap-groq", "cheap-gemini"]);
    expect(await breaker.isOpen("groq:cheap-groq")).toBe(true);
  });

  it("skips a provider whose circuit is open", async () => {
    const { run, calls, breaker } = setup();
    await breaker.open("groq:cheap-groq");
    const result = await run();
    expect(calls).toEqual(["cheap-gemini"]);
    expect(result.attempts[0].outcome).toBe("circuit_open");
  });

  it("retries a 5xx once on the same provider", async () => {
    const { run, calls } = setup({ "cheap-groq": ["server"] });
    expect((await run()).entry.provider).toBe("groq");
    expect(calls).toEqual(["cheap-groq", "cheap-groq"]);
  });

  it("opens the circuit after three failed requests", async () => {
    const { run, breaker } = setup({ "cheap-groq": "server" });
    await run();
    await run();
    expect(await breaker.isOpen("groq:cheap-groq")).toBe(false);
    await run();
    expect(await breaker.isOpen("groq:cheap-groq")).toBe(true);
  });

  it("does not retry a timeout", async () => {
    const { run, calls } = setup({ "cheap-groq": "timeout" });
    await run();
    expect(calls).toEqual(["cheap-groq", "cheap-gemini"]);
  });

  it("does not fall back on a bad request", async () => {
    const { run, calls } = setup({ "cheap-groq": "bad_request" });
    await expect(run()).rejects.toBeInstanceOf(BadInputError);
    expect(calls).toEqual(["cheap-groq"]);
  });

  it.each(["auth", "decommissioned"] as const)("opens the circuit on %s", async (kind) => {
    const { run, breaker } = setup({ "cheap-groq": kind });
    await run();
    expect(await breaker.isOpen("groq:cheap-groq")).toBe(true);
  });

  it("skips providers that have no key without counting a fallback", async () => {
    const { deps } = setup();
    deps.hasKey = (p: ProviderName) => p === "openrouter";
    const result = await runChain("cheap", tiers, request, deps);
    expect(result).toMatchObject({ entry: { provider: "openrouter" }, fallbacksUsed: 0 });
  });

  it("escalates from cheap to strong when every cheap provider fails", async () => {
    const { run } = setup({ "cheap-groq": "rate_limit", "cheap-gemini": "rate_limit", "cheap-openrouter": "rate_limit" });
    expect(await run()).toMatchObject({ tier: "strong", escalated: true, fallbacksUsed: 3 });
  });

  it("gives up when both tiers fail, and never moves strong to cheap", async () => {
    const every = Object.fromEntries(
      ["groq", "gemini", "openrouter"].map((p) => [`strong-${p}`, "timeout" as ProviderErrorKind]),
    );
    const { run, calls } = setup(every);
    await expect(run("strong")).rejects.toBeInstanceOf(AllProvidersFailedError);
    expect(calls.every((m) => m.startsWith("strong-"))).toBe(true);
  });

  it("tries a nearly exhausted provider last", async () => {
    const { run, calls, call } = setup();
    call.mockImplementationOnce(async () => ok({ "x-ratelimit-remaining-requests": "1" }));
    await run();
    await run();
    expect(calls).toEqual(["cheap-gemini"]);
  });

  it("stops when the request deadline has passed", async () => {
    const { deps, calls } = setup({ "cheap-groq": "timeout" });
    let time = 0;
    deps.now = () => (time += 26_000);
    await expect(runChain("cheap", tiers, request, deps)).rejects.toBeInstanceOf(AllProvidersFailedError);
    expect(calls.length).toBeLessThan(3);
  });

  it("passes unexpected errors through", async () => {
    const { deps } = setup();
    deps.call = async () => {
      throw new TypeError("bug");
    };
    await expect(runChain("cheap", tiers, request, deps)).rejects.toThrow("bug");
  });
});
