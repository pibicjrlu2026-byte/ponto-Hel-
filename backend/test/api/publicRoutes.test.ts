import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { restoreFetch } from "../support/env.js";
import { GET as listPoints } from "../../api/points/index.js";
import { POST as planRoute } from "../../api/route.js";
import { RATE_LIMITS } from "../../src/app/rateLimits.js";

afterEach(restoreFetch);

const routeRequest = (ip: string) =>
  new Request("http://x/api/route", {
    method: "POST",
    headers: { "x-forwarded-for": ip },
    body: JSON.stringify({ from: { lat: -9.55, lng: -35.77 }, to: { lat: -9.556, lng: -35.776 } }),
  });

describe("rotas públicas", () => {
  it("POST /api/route responde 429 com Retry-After depois do limite por IP", async () => {
    globalThis.fetch = async () => new Response("fora", { status: 502 });
    for (let i = 0; i < RATE_LIMITS.route.limit; i++) assert.equal((await planRoute(routeRequest("203.0.113.7"))).status, 200);
    const blocked = await planRoute(routeRequest("203.0.113.7"));
    assert.equal(blocked.status, 429);
    assert.ok(Number(blocked.headers.get("retry-after")) > 0);
    assert.equal((await planRoute(routeRequest("203.0.113.8"))).status, 200);
  });
  it("falha do Firestore não vaza detalhes na resposta", async () => {
    const original = console.error;
    console.error = () => undefined;
    globalThis.fetch = async () => { throw new Error("getaddrinfo ENOTFOUND firestore.googleapis.com chave-de-teste"); };
    try {
      const res = await listPoints(new Request("http://x/api/points"));
      const text = await res.text();
      assert.equal(res.status, 503);
      assert.equal(JSON.parse(text).title, "Não foi possível consultar os pontos agora");
      assert.doesNotMatch(text, /ENOTFOUND|firestore|chave/);
    } finally {
      console.error = original;
    }
  });
});
