import OpenAI from "openai";
import { afterEach, describe, expect, it, vi } from "vitest";
import { callModel, toProviderError } from "@/lib/providers/openaiCompat";

const apiError = (status: number, message = "x", headers: Record<string, string> = {}) =>
  OpenAI.APIError.generate(status, { error: { message } }, message, new Headers(headers));

describe("error mapping", () => {
  it.each([
    [429, "rate_limit"],
    [500, "server"],
    [503, "server"],
    [401, "auth"],
    [403, "auth"],
    [404, "decommissioned"],
    [400, "bad_request"],
  ])("maps HTTP %i to %s", (status, kind) => {
    expect(toProviderError(apiError(status as number), "groq", false).kind).toBe(kind);
  });

  it("reads retry-after", () => {
    expect(toProviderError(apiError(429, "slow", { "retry-after": "12" }), "groq", false).retryAfterSec).toBe(12);
  });

  it("treats Gemini's 400 for a bad key as auth", () => {
    expect(toProviderError(apiError(400, "API key not valid"), "gemini", false).kind).toBe("auth");
  });

  it("recognises a decommissioned model", () => {
    expect(toProviderError(apiError(400, "model has been decommissioned"), "groq", false).kind).toBe("decommissioned");
  });

  it("reports aborts as timeouts and unknown errors as server errors", () => {
    expect(toProviderError(new Error("aborted"), "groq", true).kind).toBe("timeout");
    expect(toProviderError(new Error("ECONNRESET"), "groq", false).kind).toBe("server");
  });
});

describe("callModel against a stubbed HTTP API", () => {
  const args = {
    provider: "groq" as const,
    model: "openai/gpt-oss-20b",
    params: { reasoning_effort: "low" },
    messages: [{ role: "user" as const, content: "12345678" }],
    maxTokens: 50,
    temperature: 0,
    timeoutMs: 5000,
  };
  const reply = (body: unknown, init: ResponseInit = {}) => {
    const fetch = vi.fn(async () => Response.json(body, init));
    vi.stubGlobal("fetch", fetch);
    vi.stubEnv("GROQ_API_KEY", "test-key");
    return fetch;
  };
  const completion = (content: string, usage?: object) => ({ choices: [{ message: { content } }], usage });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("sends the model parameters and reads usage and headers", async () => {
    const fetch = reply(completion(" hi ", { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 }), {
      headers: { "x-ratelimit-remaining-requests": "7" },
    });
    const result = await callModel(args);
    expect(result).toMatchObject({ text: "hi", inputTokens: 10, outputTokens: 5, tokensEstimated: false });
    expect(result.rawHeaders["x-ratelimit-remaining-requests"]).toBe("7");
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(String(url)).toBe("https://api.groq.com/openai/v1/chat/completions");
    expect(JSON.parse(String(init.body))).toMatchObject({ max_completion_tokens: 50, reasoning_effort: "low" });
  });

  it("counts hidden reasoning tokens that only appear in the total", async () => {
    reply(completion("hi", { prompt_tokens: 10, completion_tokens: 5, total_tokens: 100 }));
    expect((await callModel(args)).outputTokens).toBe(90);
  });

  it("estimates tokens when usage is missing", async () => {
    reply(completion("abcdefgh"));
    expect(await callModel(args)).toMatchObject({ inputTokens: 2, outputTokens: 2, tokensEstimated: true });
  });

  it("treats an empty answer as a server error", async () => {
    reply(completion(""));
    await expect(callModel(args)).rejects.toMatchObject({ kind: "server" });
  });

  it("turns HTTP errors into typed errors without retrying", async () => {
    const fetch = reply({ error: { message: "slow down" } }, { status: 429, headers: { "retry-after": "9" } });
    await expect(callModel(args)).rejects.toMatchObject({ kind: "rate_limit", retryAfterSec: 9 });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("fails fast when the key is missing", async () => {
    vi.stubEnv("GROQ_API_KEY", "");
    await expect(callModel(args)).rejects.toMatchObject({ kind: "auth" });
  });
});
