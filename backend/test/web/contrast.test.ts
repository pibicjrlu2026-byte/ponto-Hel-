import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const css = readFileSync(new URL("../../public/styles.css", import.meta.url), "utf8");

/** Variáveis de :root, a primeira (tema claro) e a dentro de prefers-color-scheme: dark. */
function themes() {
  const darkStart = css.indexOf("@media (prefers-color-scheme: dark)");
  const read = (block: string) => Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1]!, m[2]!]));
  return { claro: read(css.slice(0, darkStart)), escuro: read(css.slice(darkStart, css.indexOf("}", css.indexOf("{", darkStart) + 1) + 1)) };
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
];

describe("página pública: contraste mínimo de 4,5:1", () => {
  for (const [name, vars] of Object.entries(themes())) {
    it(`tema ${name}`, () => {
      for (const [fg, bg] of PAIRS) {
        assert.ok(vars[fg] && vars[bg], `falta --${fg} ou --${bg} no tema ${name}`);
        const ratio = contrast(vars[fg]!, vars[bg]!);
        assert.ok(ratio >= 4.5, `--${fg} sobre --${bg} (${name}): ${ratio.toFixed(2)}:1`);
      }
    });
  }
});
