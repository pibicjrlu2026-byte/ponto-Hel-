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
    // O único bloco sem src é o JSON-LD, que o navegador não executa.
    assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)(?![^>]*type="application\/ld\+json")[^>]*>/);
    assert.doesNotMatch(html, /<style\b/);
    assert.doesNotMatch(html, /\sstyle=/);
    assert.doesNotMatch(html, /\son[a-z]+=/i);
  });

  it("só carrega arquivos do próprio site (nada de CDN)", () => {
    for (const m of html.matchAll(/<(?:script|link)\b(?![^>]*rel="canonical")[^>]*(?:src|href)="([^"]+)"/g)) assert.match(m[1]!, /^\//, m[1]);
    assert.doesNotMatch(app, /https:\/\/(?!tiles\.openfreemap\.org)[^"`]*\.(?:m?js|css)/);
  });

  it("tem o link do APK e a lista como alternativa ao mapa", () => {
    assert.match(html, /href="https:\/\/github\.com\/pibicjrlu2026-byte\/ponto-Hel-\/releases\/download\/apk-latest\/ponto-helo\.apk"/);
    assert.match(html, /<ol id="pontos"/);
    assert.match(html, /href="#lista"/);
  });

  it("destaca o download do APK logo depois do cabeçalho e antes do mapa", () => {
    const header = html.indexOf("<header class=\"topo\">");
    const download = html.indexOf("class=\"download-destaque\"");
    const main = html.indexOf("<main>");
    assert.ok(header >= 0 && download > header && main > download);
    assert.match(html.slice(download, main), /Baixar APK para Android/);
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

  it("tem SEO básico: título, descrição, canônica, Open Graph, um só h1 e dados estruturados válidos", () => {
    assert.match(html, /<title>[^<]{10,60}<\/title>/);
    assert.match(html, /<meta name="description" content="[^"]{50,160}"/);
    assert.match(html, /<link rel="canonical" href="https:\/\/ponto-helo-api\.vercel\.app\/"/);
    assert.match(html, /<meta property="og:image" content="https:\/\/ponto-helo-api\.vercel\.app\/og\.png"/);
    assert.doesNotMatch(html, /noindex/);
    assert.equal(html.match(/<h1\b/g)?.length, 1);
    const ld = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html);
    assert.ok(ld, "falta o JSON-LD");
    assert.equal(JSON.parse(ld[1]!)["@context"], "https://schema.org");
  });

  it("imagem de compartilhamento em 1200×630 e ícone para a tela inicial", () => {
    const png = read("og.png");
    assert.equal(png.readUInt32BE(16), 1200);
    assert.equal(png.readUInt32BE(20), 630);
    assert.equal(read("apple-touch-icon.png").readUInt32BE(16), 180);
    assert.equal(JSON.parse(read("site.webmanifest").toString("utf8")).lang, "pt-BR");
  });

  it("robots.txt libera o site, fecha a API e aponta o sitemap com todas as páginas", () => {
    const robots = read("robots.txt").toString("utf8");
    assert.match(robots, /Disallow: \/api\//);
    assert.match(robots, /Sitemap: https:\/\/ponto-helo-api\.vercel\.app\/sitemap\.xml/);
    const sitemap = read("sitemap.xml").toString("utf8");
    for (const page of ["privacidade.html", "termos.html", "acessibilidade.html"]) assert.ok(sitemap.includes(`/${page}</loc>`), page);
  });

  for (const [page, title] of [
    ["privacidade.html", "Política de privacidade"],
    ["termos.html", "Termos de uso"],
    ["acessibilidade.html", "Acessibilidade"],
  ] as const) {
    it(`página "${title}" no mesmo visual, ligada no rodapé e sem script`, () => {
      const doc = read(page).toString("utf8");
      assert.match(doc, /<html lang="pt-BR">/);
      assert.ok(doc.includes(`<h1>${title}</h1>`));
      assert.equal(doc.match(/<h1\b/g)?.length, 1);
      assert.match(doc, /href="\/styles\.css"/);
      assert.match(doc, /href="\/"/);
      assert.match(doc, /tel:190/);
      assert.doesNotMatch(doc, /<script|<style\b|\sstyle=|\son[a-z]+=/i);
      assert.ok(html.includes(`href="/${page}"`), `index.html não liga para ${page}`);
    });
  }

  it("não deixa rastro no aparelho: títulos neutros, nada guardado no navegador e dica de aba anônima (issue #148)", () => {
    for (const page of ["index.html", "privacidade.html", "termos.html", "acessibilidade.html", "404.html", "como-atender.html", "redefinir.html"]) {
      const title = /<title>([^<]*)<\/title>/.exec(read(page).toString("utf8"))?.[1] ?? "";
      assert.ok(title.length > 0, page);
      assert.doesNotMatch(title, /Ponto Hel|mulher|violência/i, `${page}: título vai para o histórico`);
    }
    assert.doesNotMatch(app, /localStorage\.setItem|sessionStorage|indexedDB/);
    assert.match(app, /localStorage\.removeItem/);
    assert.match(html, /aba anônima/);
  });

  it("cartão de bolso \"Como atender\" para imprimir, sem script e fora da busca (issue #109)", () => {
    const doc = read("como-atender.html").toString("utf8");
    assert.match(doc, /<html lang="pt-BR">/);
    assert.match(doc, /noindex/);
    assert.doesNotMatch(doc, /<script|<style\b|\sstyle=|\son[a-z]+=/i);
    assert.equal(doc.match(/<ol class="passos">[\s\S]*?<\/ol>/)?.[0].match(/<li>/g)?.length, 6);
    assert.match(doc, /tel:190/);
    assert.match(doc, /tel:180/);
    assert.match(doc, /código de segurança/);
    assert.match(doc, /revisão pelas especialistas/);
    assert.match(read("styles.css").toString("utf8"), /@media print/);
  });

  it("tem saída rápida para um site neutro, que funciona até sem JavaScript (issue #141)", () => {
    const link = /<a id="sair-rapido"[^>]*href="(https:\/\/[^"]+)"[^>]*>Sair rápido<\/a>/.exec(html);
    assert.ok(link, "falta o link de saída rápida");
    assert.doesNotMatch(link[1]!, /ponto|helo|helô/i);
    assert.ok(html.indexOf('id="sair-rapido"') < html.indexOf("<header"), "a saída rápida vem antes do conteúdo");
    assert.match(app, /location\.replace\(sair\.href\)/);
    assert.match(app, /"Escape"/);
  });

  it("página do link de redefinição de senha: neutra, sem script inline e fora da busca (issue #154)", () => {
    const doc = read("redefinir.html").toString("utf8");
    const js = read("redefinir.js").toString("utf8");
    assert.match(doc, /<html lang="pt-BR">/);
    assert.match(doc, /<title>Redefinição de senha<\/title>/);
    assert.match(doc, /noindex/);
    assert.doesNotMatch(doc, /Ponto|Hel[oô]|ajuda|apoio|viol[eê]ncia|mulher|190|180/i, "nada que revele o app");
    assert.doesNotMatch(doc, /<script(?![^>]*\bsrc="\/redefinir\.js")[^>]*>|<style\b|\sstyle=|\son[a-z]+=/i);
    assert.match(js, /fetch\("\/api\/password-reset\/confirm"/);
    assert.match(js, /history\.replaceState/, "o token sai da barra de endereço");
    assert.doesNotMatch(js, /innerHTML|outerHTML|insertAdjacentHTML|localStorage|sessionStorage|document\.cookie/);
    assert.ok(!read("sitemap.xml").toString("utf8").includes("redefinir"));
  });

  it("o site não usa cookies nem scripts de rastreamento", () => {
    assert.doesNotMatch(app, /document\.cookie|gtag|googletagmanager|analytics|fbq\(/);
  });
});
