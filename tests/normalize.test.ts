import { describe, expect, it } from "vitest";
import { normalizeForHash, promptHash, sanitize } from "@/lib/normalize";

describe("normalize", () => {
  it("strips control and zero-width characters but keeps line breaks and tabs", () => {
    expect(sanitize(" a\u0000b\u200Bc\r\n\td \u007F")).toBe("abc\n\td");
  });

  it("ignores case and spacing in the cache form", () => {
    expect(normalizeForHash("  What  IS\n2+2? ")).toBe("what is 2+2?");
  });

  it("changes the hash with the tier and router version", () => {
    const hash = promptHash("Hi", "v1", "cheap");
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(promptHash(" hi ", "v1", "cheap")).toBe(hash);
    expect(promptHash("Hi", "v1", "strong")).not.toBe(hash);
    expect(promptHash("Hi", "v2", "cheap")).not.toBe(hash);
  });
});
