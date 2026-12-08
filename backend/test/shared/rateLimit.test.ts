import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { HttpError } from "../../src/shared/http/httpError.js";
import { enforceRateLimit } from "../../src/shared/http/rateLimit.js";
import { FixedWindowRateLimiter } from "../../src/shared/rateLimit/fixedWindowRateLimiter.js";

describe("limite de requisições", () => {
  it("permite até o limite na janela e libera na janela seguinte", async () => {
    let now = 0;
    const limiter = new FixedWindowRateLimiter({ limit: 2, windowMs: 60_000 }, { now: () => now });
    assert.deepEqual(await limiter.hit("ana"), { allowed: true });
    assert.deepEqual(await limiter.hit("ana"), { allowed: true });
    now = 15_000;
    assert.deepEqual(await limiter.hit("ana"), { allowed: false, retryAfterS: 45 });
    assert.deepEqual(await limiter.hit("bia"), { allowed: true });
    now = 60_000;
    assert.deepEqual(await limiter.hit("ana"), { allowed: true });
  });
  it("descarta janelas vencidas quando há chaves demais", async () => {
    let now = 0;
    const limiter = new FixedWindowRateLimiter({ limit: 1, windowMs: 1000 }, { now: () => now });
    for (let i = 0; i < 10_000; i++) await limiter.hit(`ip-${i}`);
    now = 2000;
    assert.deepEqual(await limiter.hit("novo"), { allowed: true });
    assert.deepEqual(await limiter.hit("ip-0"), { allowed: true });
  });
  it("estoura com 429 e Retry-After", async () => {
    const limiter = { hit: async () => ({ allowed: false as const, retryAfterS: 30 }) };
    await assert.rejects(enforceRateLimit(limiter, "ana"), (e: unknown) => e instanceof HttpError && e.status === 429 && e.headers["Retry-After"] === "30");
    await enforceRateLimit({ hit: async () => ({ allowed: true as const }) }, "ana");
  });
});
