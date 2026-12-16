import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { headersFor, type VercelHeaderRule } from "../../scripts/vercelHeaders.js";

type VercelConfig = { outputDirectory?: string; buildCommand?: string; headers: VercelHeaderRule[] };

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
  "Access-Control-Allow-Headers": "Authorization, Content-Type, Idempotency-Key",
};

const TILES = "https://tiles.openfreemap.org";

/** Página pública do mapa (issue #118): só arquivos do próprio site, mais os mapas do OpenFreeMap. */
const PAGE_CSP: Record<string, string[]> = {
  "default-src": ["'none'"],
  "script-src": ["'self'"],
  "style-src": ["'self'"],
  "img-src": ["'self'", "data:", "blob:", TILES],
  "connect-src": ["'self'", TILES],
  "worker-src": ["'self'"],
  "manifest-src": ["'self'"],
  "frame-ancestors": ["'none'"],
  "base-uri": ["'none'"],
  "form-action": ["'none'"],
};

const PAGE_EXPECTED: Record<string, string> = {
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
  "Permissions-Policy": "geolocation=(self), camera=(), microphone=()",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Resource-Policy": "same-origin",
};

/** Páginas com Google Maps: a chave é restrita ao site, então o Google precisa receber a origem (nunca o caminho). */
const MAP_EXPECTED = { ...PAGE_EXPECTED, "Referrer-Policy": "strict-origin" };

const PAGE_PATHS = ["/", "/index.html", "/consent.js", "/inicio.js", "/logo.png", "/googleMap.js", "/app.js", "/lib.js", "/styles.css", "/icon.svg", "/vendor/maplibre-gl@6.21.0/maplibre-gl.mjs", "/nao-existe"];
const API_PATHS = ["/api/health", "/api/points", "/api/points/abc", "/api/training/submit"];

function parseCsp(value: string): Record<string, string[]> {
  return Object.fromEntries(
    value
      .split(";")
      .map((d) => d.trim().split(/\s+/))
      .filter((parts) => parts[0])
      .map(([name, ...sources]) => [name!, sources]),
  );
}

describe("cabeçalhos de segurança (vercel.json)", () => {
  it("todas as rotas /api recebem os cabeçalhos esperados", () => {
    const api = vercel.headers.find((h) => h.source === "/api/(.*)");
    assert.ok(api, "falta a regra /api/(.*) em vercel.json");
    const actual = Object.fromEntries(api.headers.map((h) => [h.key, h.value]));
    for (const [key, value] of Object.entries(EXPECTED)) assert.equal(actual[key], value, key);
  });

  it("as rotas /api não recebem nada da regra da página", () => {
    for (const path of API_PATHS) assert.deepEqual(headersFor(vercel.headers, path), EXPECTED, path);
  });

  it("a página e seus arquivos recebem CSP restrita e os demais cabeçalhos", () => {
    for (const path of PAGE_PATHS) {
      const headers = headersFor(vercel.headers, path);
      assert.deepEqual(parseCsp(headers["Content-Security-Policy"] ?? ""), PAGE_CSP, path);
      for (const [key, value] of Object.entries(PAGE_EXPECTED)) assert.equal(headers[key], value, `${path}: ${key}`);
      assert.equal(headers["Access-Control-Allow-Origin"], undefined, `${path}: página não precisa de CORS`);
    }
  });

  it("a página do mapa aceita só o Google Maps e o OpenFreeMap além do próprio site", () => {
    const headers = headersFor(vercel.headers, "/mapa.html");
    const csp = parseCsp(headers["Content-Security-Policy"] ?? "");
    assert.deepEqual(csp["script-src"], ["'self'", "https://maps.googleapis.com", "https://maps.gstatic.com"]);
    assert.deepEqual(csp["connect-src"], ["'self'", TILES, "https://maps.googleapis.com", "https://*.gstatic.com"]);
    assert.deepEqual(csp["default-src"], ["'none'"]);
    assert.deepEqual(csp["frame-ancestors"], ["'none'"]);
    assert.ok(!(headers["Content-Security-Policy"] ?? "").includes("unsafe-eval"));
    for (const [key, value] of Object.entries(MAP_EXPECTED)) assert.equal(headers[key], value, key);
  });

  it("o app web em /app (iPhone) só fala com o próprio site, os mapas e o Firebase; não recebe a CSP da página", () => {
    const firebase = ["https://firestore.googleapis.com", "https://identitytoolkit.googleapis.com", "https://securetoken.googleapis.com"];
    // Google Maps JavaScript API (quando o build tem a chave web): script e dados só dos hosts do Google Maps.
    const googleMaps = ["https://maps.googleapis.com", "https://*.gstatic.com"];
    for (const path of ["/app", "/app/", "/app/index.html", "/app/_expo/static/js/web/entry.js", "/app/criar-conta"]) {
      const headers = headersFor(vercel.headers, path);
      const csp = parseCsp(headers["Content-Security-Policy"] ?? "");
      assert.deepEqual(csp["script-src"], ["'self'", "https://maps.googleapis.com", "https://maps.gstatic.com"], path);
      assert.deepEqual(csp["connect-src"], ["'self'", TILES, ...firebase, ...googleMaps], path);
      assert.ok(!csp["script-src"]!.some((s) => s.includes("*")), `${path}: script-src sem curinga`);
      assert.deepEqual(csp["frame-ancestors"], ["'none'"], path);
      for (const [key, value] of Object.entries(MAP_EXPECTED)) assert.equal(headers[key], value, `${path}: ${key}`);
      assert.ok(!(headers["Content-Security-Policy"] ?? "").includes("unsafe-eval"), path);
    }
  });

  it("a CSP da página não libera código inline, eval nem origens curinga", () => {
    const csp = headersFor(vercel.headers, "/")["Content-Security-Policy"] ?? "";
    for (const forbidden of ["'unsafe-inline'", "'unsafe-eval'", "'unsafe-hashes'", "'wasm-unsafe-eval'", "*", "http:", "https: "]) {
      assert.ok(!csp.split(/[\s;]+/).includes(forbidden.trim()), `CSP contém ${forbidden}`);
    }
  });

  it("a MapLibre versionada fica em cache longo; a página não", () => {
    assert.equal(headersFor(vercel.headers, "/vendor/maplibre-gl@6.21.0/maplibre-gl.mjs")["Cache-Control"], "public, max-age=31536000, immutable");
    assert.equal(headersFor(vercel.headers, "/")["Cache-Control"], undefined);
  });

  it("só public/ é publicado como arquivo estático (nada de src/ ou test/)", () => {
    assert.equal(vercel.outputDirectory, "public");
  });

  it("gera o app Expo web no deploy Vercel", () => {
    assert.equal(vercel.buildCommand, "bash scripts/buildWebApp.sh");
  });
});
