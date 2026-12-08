import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

type VercelConfig = { headers: { source: string; headers: { key: string; value: string }[] }[] };

const vercel = JSON.parse(readFileSync(new URL("../../vercel.json", import.meta.url), "utf8")) as VercelConfig;

const EXPECTED: Record<string, string> = {
  "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'; base-uri 'none'",
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
  "Permissions-Policy": "geolocation=(), camera=(), microphone=()",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Resource-Policy": "cross-origin",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Authorization, Content-Type",
};

describe("cabeçalhos de segurança (vercel.json)", () => {
  it("todas as rotas /api recebem os cabeçalhos esperados", () => {
    const api = vercel.headers.find((h) => h.source === "/api/(.*)");
    assert.ok(api, "falta a regra /api/(.*) em vercel.json");
    const actual = Object.fromEntries(api.headers.map((h) => [h.key, h.value]));
    for (const [key, value] of Object.entries(EXPECTED)) assert.equal(actual[key], value, key);
  });
});
