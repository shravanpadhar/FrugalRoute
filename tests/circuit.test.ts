import { beforeEach, describe, expect, it, vi } from "vitest";
import { createCircuitBreaker } from "@/lib/circuit";
import { MemoryStore, type KVStore } from "@/lib/kv";

let time = 0;
let store: MemoryStore;
beforeEach(() => {
  time = 0;
  store = new MemoryStore(() => time);
});
const seconds = (s: number) => (time += s * 1000);

describe("circuit breaker", () => {
  it("opens after three failures within the window", async () => {
    const breaker = createCircuitBreaker(store);
    await breaker.recordFailure("p");
    await breaker.recordFailure("p");
    expect(await breaker.isOpen("p")).toBe(false);
    await breaker.recordFailure("p");
    expect(await breaker.isOpen("p")).toBe(true);
    seconds(61);
    expect(await breaker.isOpen("p")).toBe(false);
  });

  it("forgets failures older than 120 seconds", async () => {
    const breaker = createCircuitBreaker(store);
    await breaker.recordFailure("p");
    await breaker.recordFailure("p");
    seconds(121);
    await breaker.recordFailure("p");
    expect(await breaker.isOpen("p")).toBe(false);
  });

  it("caps how long a circuit stays open", async () => {
    const breaker = createCircuitBreaker(store);
    await breaker.open("p", 10_000);
    seconds(299);
    expect(await breaker.isOpen("p")).toBe(true);
    seconds(2);
    expect(await breaker.isOpen("p")).toBe(false);
  });

  it("marks a provider low for 30 seconds", async () => {
    const breaker = createCircuitBreaker(store);
    await breaker.markLow("p");
    expect(await breaker.isLow("p")).toBe(true);
    seconds(31);
    expect(await breaker.isLow("p")).toBe(false);
  });

  it("treats a broken store as closed", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const fail = async () => {
      throw new Error("down");
    };
    const broken = { get: fail, set: fail, incr: fail, ping: fail, kind: "memory" } as unknown as KVStore;
    const breaker = createCircuitBreaker(broken);
    await breaker.recordFailure("p");
    await breaker.open("p");
    await breaker.markLow("p");
    expect(await breaker.isOpen("p")).toBe(false);
    expect(await breaker.isLow("p")).toBe(false);
  });
});
