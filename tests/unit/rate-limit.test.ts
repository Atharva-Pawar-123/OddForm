import { describe, expect, it } from "vitest";
import { InMemoryRateLimiter } from "@/lib/adapters/rate-limit";

describe("InMemoryRateLimiter", () => {
  it("allows requests up to the limit and blocks excess within window", async () => {
    const limiter = new InMemoryRateLimiter();
    const key = `test-ip-${Date.now()}`;

    const r1 = await limiter.consume(key, 2, 10_000);
    const r2 = await limiter.consume(key, 2, 10_000);
    const r3 = await limiter.consume(key, 2, 10_000);

    expect(r1.allowed).toBe(true);
    expect(r1.remaining).toBe(1);
    expect(r2.allowed).toBe(true);
    expect(r2.remaining).toBe(0);
    expect(r3.allowed).toBe(false);
    expect(r3.remaining).toBe(0);
  });
});
