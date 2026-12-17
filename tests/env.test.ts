import { afterEach, describe, expect, it, vi } from "vitest";
import { getEnv } from "@/lib/env";

describe("getEnv", () => {
  afterEach(() => vi.unstubAllEnvs());

  it.each(['"https://example.upstash.io"', "'https://example.upstash.io'", " https://example.upstash.io "])(
    "accepts %s",
    (raw) => {
      vi.stubEnv("UPSTASH_REDIS_REST_URL", raw);
      expect(getEnv().UPSTASH_REDIS_REST_URL).toBe("https://example.upstash.io");
    },
  );

  it("treats empty quotes as not set", () => {
    vi.stubEnv("GROQ_API_KEY", '""');
    expect(getEnv().GROQ_API_KEY).toBeUndefined();
  });

  it("still rejects a value that is not a URL", () => {
    vi.stubEnv("UPSTASH_REDIS_REST_URL", '"nope"');
    expect(() => getEnv()).toThrow(/UPSTASH_REDIS_REST_URL/);
  });
});
