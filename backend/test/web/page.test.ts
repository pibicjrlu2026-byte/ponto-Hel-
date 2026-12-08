import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";

const publicUrl = new URL("../../public/", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, publicUrl));
const html = read("index.html").toString("utf8");
const app = read("app.js").toString("utf8");

/** MapLibre GL JS 6.21.0 do npm (licença BSD-3-Clause), sem alterações. */
const MAPLIBRE_DIR = "vendor/maplibre-gl@6.21.0/";
const MAPLIBRE_SHA256: Record<string, string> = {
  "LICENSE.txt": "ee5fc05a0677eaf69601d2c7db0d9ecd6cc27c3abc1d0733bc9ed34707cf8ef2",
  "maplibre-gl.css": "a90798a1953017790e590f7e1bd35ff103a8a4263972cb47290b78adf86f8c20",
  "maplibre-gl.mjs": "4e2ae64b895d3e7830fafb50b17a3ef4a11ccd648e5ddcc7c35d6263a4e4b8f1",
  "maplibre-gl-worker.mjs": "ca8f8620e73ccfbb761624c9a54773630c7e2cff6ce1d2db52839a801aaddba8",
};

describe("página pública (public/)", () => {
  it("está em português e explica o que é um Ponto Helô", () => {
    assert.match(html, /<html lang="pt-BR">/);
    assert.match(html, /Um Ponto Helô é um comércio/);
  });

  it("não tem script nem estilo inline (a CSP bloquearia)", () => {
    assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)[^>]*>/);
    assert.doesNotMatch(html, /<style\b/);
    assert.doesNotMatch(html, /\sstyle=/);
    assert.doesNotMatch(html, /\son[a-z]+=/i);
  });

  it("só carrega arquivos do próprio site (nada de CDN)", () => {
    for (const m of html.matchAll(/<(?:script|link)\b[^>]*(?:src|href)="([^"]+)"/g)) assert.match(m[1]!, /^\//, m[1]);
    assert.doesNotMatch(app, /https:\/\/(?!tiles\.openfreemap\.org)[^"`]*\.(?:m?js|css)/);
  });

  it("tem o link do APK e a lista como alternativa ao mapa", () => {
    assert.match(html, /href="https:\/\/github\.com\/pibicjrlu2026-byte\/ponto-Hel-\/releases\/download\/apk-latest\/ponto-helo\.apk"/);
    assert.match(html, /<ol id="pontos"/);
    assert.match(html, /href="#lista"/);
  });

  it("dados da API entram como texto, nunca como HTML", () => {
    assert.doesNotMatch(app, /innerHTML|outerHTML|insertAdjacentHTML|document\.write|setHTML\(/);
  });

  it("usa a MapLibre versionada da pasta vendor, sem alterações e com a licença", () => {
    assert.ok(app.includes(`"/${MAPLIBRE_DIR}maplibre-gl.mjs"`), "app.js deve importar a MapLibre da pasta vendor");
    assert.deepEqual(readdirSync(new URL(MAPLIBRE_DIR, publicUrl)).sort(), Object.keys(MAPLIBRE_SHA256).sort());
    for (const [file, sha] of Object.entries(MAPLIBRE_SHA256)) {
      assert.equal(createHash("sha256").update(read(MAPLIBRE_DIR + file)).digest("hex"), sha, file);
    }
    assert.match(read(`${MAPLIBRE_DIR}maplibre-gl.mjs`).toString("utf8").slice(0, 200), /MapLibre GL JS[\s\S]*v6\.21\.0/);
  });

  it("tem página 404 com o mesmo visual e o link de volta ao mapa", () => {
    const notFound = read("404.html").toString("utf8");
    assert.match(notFound, /<html lang="pt-BR">/);
    assert.match(notFound, /href="\/styles\.css"/);
    assert.match(notFound, /href="\/"/);
    assert.match(notFound, /noindex/);
    assert.doesNotMatch(notFound, /<script|<style\b|\sstyle=|\son[a-z]+=/i);
  });
});
