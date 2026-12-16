import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CachedRouteProvider, ROUTE_CACHE_MS } from "../../../src/modules/route/infra/cachedRouteProvider.js";
import { straightLine, type Route } from "../../../src/modules/route/route.js";

const A = { lat: -9.65, lng: -35.73 };
const B = { lat: -9.66, lng: -35.74 };
const C = { lat: -9.67, lng: -35.75 };

function setup(answer: () => Route | null = () => straightLine(A, B), max?: number) {
  let now = 1_000;
  let calls = 0;
  const inner = { walking: async () => (calls++, answer()) };
  const cache = new CachedRouteProvider(inner, { now: () => now }, max);
  return { cache, calls: () => calls, advance: (ms: number) => (now += ms) };
}

describe("cache de rotas a pé", () => {
  it("a mesma rota só vai ao provedor uma vez dentro do prazo", async () => {
    const { cache, calls, advance } = setup();
    const first = await cache.walking(A, B);
    advance(ROUTE_CACHE_MS - 1);
    assert.deepEqual(await cache.walking(A, B), first);
    assert.equal(calls(), 1);
    advance(1);
    await cache.walking(A, B);
    assert.equal(calls(), 2);
  });

  it("origem, destino ou sentido diferente é outra rota", async () => {
    const { cache, calls } = setup();
    await cache.walking(A, B);
    await cache.walking(B, A);
    await cache.walking(A, C);
    assert.equal(calls(), 3);
  });

  it("sem caminho ou com erro, pergunta de novo", async () => {
    const empty = setup(() => null);
    await empty.cache.walking(A, B);
    await empty.cache.walking(A, B);
    assert.equal(empty.calls(), 2);
    const failing = setup(() => {
      throw new Error("fora");
    });
    await assert.rejects(failing.cache.walking(A, B));
    await assert.rejects(failing.cache.walking(A, B));
    assert.equal(failing.calls(), 2);
  });

  it("cheio, descarta a rota mais antiga", async () => {
    const { cache, calls } = setup(undefined, 2);
    await cache.walking(A, B);
    await cache.walking(B, C);
    await cache.walking(A, C);
    await cache.walking(B, C);
    assert.equal(calls(), 3);
    await cache.walking(A, B);
    assert.equal(calls(), 4);
  });
});
