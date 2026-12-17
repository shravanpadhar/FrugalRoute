import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryStore, resetStore } from "@/lib/kv";
import { ProviderError, type CallArgs } from "@/lib/providers/types";

const mocks = vi.hoisted(() => ({ call: vi.fn(), db: vi.fn() }));
vi.mock("@/lib/providers/openaiCompat", () => ({ callModel: mocks.call, apiKey: () => "test-key" }));
vi.mock("@/lib/db", () => ({ getDb: () => mocks.db }));

const { POST } = await import("@/app/api/chat/route");
const stats = await import("@/app/api/stats/route");

const post = (body: unknown, ip = "1.1.1.1") =>
  POST(
    new Request("http://localhost/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": ip },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );

beforeEach(() => {
  resetStore(new MemoryStore());
  vi.unstubAllEnvs();
  vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.db.mockReset().mockResolvedValue([]);
  mocks.call.mockReset().mockResolvedValue({
    text: "4",
    inputTokens: 100,
    outputTokens: 20,
    tokensEstimated: false,
    rawHeaders: {},
  });
});

describe("POST /api/chat", () => {
  it("answers with a receipt and serves the repeat from cache at no cost", async () => {
    const first = await (await post({ prompt: "What is 2+2?" })).json();
    expect(first.answer).toBe("4");
    expect(first.receipt).toMatchObject({ tier: "cheap", provider: "groq", cache_hit: false, fallbacks_used: 0 });
    expect(first.receipt.savings_pct).toBeGreaterThan(0);

    const second = await (await post({ prompt: "  what is 2+2?  " })).json();
    expect(second.receipt).toMatchObject({ cache_hit: true, cost_usd: 0, savings_pct: 100 });
    expect(mocks.call).toHaveBeenCalledTimes(1);
  });

  it("never stores the prompt or answer in the database", async () => {
    await post({ prompt: "my secret question" });
    const [, params] = mocks.db.mock.calls[0];
    expect(JSON.stringify(params)).not.toContain("secret");
  });

  it("honours forceTier and keeps a separate cache entry for it", async () => {
    await post({ prompt: "Hi" });
    const forced = await (await post({ prompt: "Hi", forceTier: "strong" })).json();
    expect(forced.receipt).toMatchObject({ tier: "strong", forced: true, cache_hit: false, savings_pct: 0 });
  });

  it("reports which provider was skipped on fallback", async () => {
    mocks.call.mockImplementationOnce(async ({ provider }: CallArgs) => {
      throw new ProviderError("rate_limit", provider, "busy");
    });
    const body = await (await post({ prompt: "Hi" })).json();
    expect(body.receipt).toMatchObject({ provider: "gemini", fallbacks_used: 1 });
    expect(body.receipt.skipped).toEqual([{ provider: "groq", reason: "rate_limit" }]);
  });

  it("rejects the ninth request in a minute, per IP", async () => {
    for (let i = 0; i < 8; i++) expect((await post({ prompt: `q${i}` })).status).toBe(200);
    const blocked = await post({ prompt: "q9" });
    expect(blocked.status).toBe(429);
    expect((await blocked.json()).error).toMatchObject({ code: "RATE_LIMITED" });
    expect(blocked.headers.get("retry-after")).toBeTruthy();
    expect((await post({ prompt: "q9" }, "2.2.2.2")).status).toBe(200);
  });

  it("enforces the global daily cap", async () => {
    vi.stubEnv("DAILY_REQUEST_CAP", "1");
    await post({ prompt: "a" });
    const blocked = await post({ prompt: "b" }, "2.2.2.2");
    expect((await blocked.json()).error.code).toBe("DAILY_CAP");
  });

  it.each([
    ["empty prompt", { prompt: "" }],
    ["only control characters", { prompt: "\u0000\u0001  " }],
    ["too long", { prompt: "x".repeat(2001) }],
    ["wrong type", { prompt: 5 }],
    ["unknown tier", { prompt: "a", forceTier: "mid" }],
    ["not JSON", "prompt=hi"],
  ])("returns 400 for %s", async (_name, body) => {
    const response = await post(body);
    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe("BAD_INPUT");
    expect(mocks.call).not.toHaveBeenCalled();
  });

  it("returns 503 when every provider fails, and logs the error", async () => {
    mocks.call.mockImplementation(async ({ provider }: CallArgs) => {
      throw new ProviderError("timeout", provider, "slow");
    });
    const response = await post({ prompt: "Hi" });
    expect(response.status).toBe(503);
    expect((await response.json()).error.code).toBe("ALL_PROVIDERS_FAILED");
    expect(mocks.db.mock.calls[0][1]).toContain("error");
  });

  it("still answers when the database is down", async () => {
    mocks.db.mockRejectedValue(new Error("down"));
    expect((await post({ prompt: "Hi" })).status).toBe(200);
  });

  it("hides internal errors from the caller", async () => {
    mocks.call.mockRejectedValue(new Error("secret stack detail"));
    const response = await post({ prompt: "Hi" });
    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain("secret stack");
  });
});

describe("GET /api/stats", () => {
  const get = (query = "") => stats.GET(new Request(`http://localhost/api/stats${query}`));

  it("validates the day range", async () => {
    for (const bad of ["?days=0", "?days=31", "?days=abc"]) expect((await get(bad)).status).toBe(400);
  });

  it("returns cacheable totals", async () => {
    const response = await get("?days=1");
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("s-maxage=60");
  });

  it("falls back to the Redis counter when the database is down", async () => {
    await post({ prompt: "Hi" });
    mocks.db.mockRejectedValue(new Error("down"));
    const response = await get();
    expect(response.status).toBe(503);
    expect((await response.json()).requests_today).toBe(1);
  });
});
