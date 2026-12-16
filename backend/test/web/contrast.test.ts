import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const css = readFileSync(new URL("../../public/styles.css", import.meta.url), "utf8");

/** Variáveis de :root, a primeira (tema claro) e a dentro de prefers-color-scheme: dark. */
function themes() {
  const darkStart = css.indexOf("@media (prefers-color-scheme: dark)");
  const read = (block: string) => Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1]!, m[2]!]));
  return { claro: read(css.slice(0, darkStart)), escuro: read(css.slice(darkStart, css.indexOf("}", css.indexOf("{", darkStart) + 1) + 1)), inicio: read(/\n\.inicio \{[^}]*\}/.exec(css)?.[0] ?? "") };
}

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

/** Pares texto/fundo usados em styles.css. */
const PAIRS: [string, string][] = [
  ["texto", "fundo"],
  ["texto", "superficie"],
  ["suave", "fundo"],
  ["suave", "superficie"],
  ["primaria", "fundo"],
  ["primaria", "superficie"],
  ["sobre-primaria", "primaria"],
  ["texto", "superficie-primaria"],
  ["sucesso", "superficie-sucesso"],
  ["texto", "elevada"],
  ["primaria", "elevada"],
];

describe("página pública: contraste mínimo de 4,5:1", () => {
  for (const [name, vars] of Object.entries(themes())) {
    it(`tema ${name}`, () => {
      for (const [fg, bg] of PAIRS) {
        // A página inicial não usa o selo com fundo verde.
        if (name === "inicio" && bg === "superficie-sucesso") continue;
        assert.ok(vars[fg] && vars[bg], `falta --${fg} ou --${bg} no tema ${name}`);
        const ratio = contrast(vars[fg]!, vars[bg]!);
        assert.ok(ratio >= 4.5, `--${fg} sobre --${bg} (${name}): ${ratio.toFixed(2)}:1`);
      }
    });
  }
});

it("botões de emergência e textos de apoio da página inicial: 4,5:1", () => {
  const { inicio } = themes();
  for (const [fg, bg] of [["#ffffff", inicio["emergencia"]!], [inicio["sucesso"]!, inicio["superficie"]!], [inicio["suave"]!, inicio["elevada"]!]] as const) assert.ok(contrast(fg, bg) >= 4.5, `${fg} sobre ${bg}`);
});

describe("modo escuro em camadas, sem preto puro", () => {
  it("fundo < superfície < elevada, e o fundo não é preto", () => {
    const { escuro } = themes();
    const [f, s, e] = [escuro["fundo"]!, escuro["superficie"]!, escuro["elevada"]!].map(luminance);
    assert.ok(f! < s! && s! < e!, "as camadas devem clarear de baixo para cima");
    assert.ok(f! > 0.008, `fundo escuro muito perto do preto (luminância ${f!.toFixed(4)})`);
  });
});
