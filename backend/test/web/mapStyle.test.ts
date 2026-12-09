import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DARK_BACKGROUND, darkColor, darkMapStyle, oklchToRgb, parseColor, rgbToOklch } from "../../public/mapStyle.js";

const L = (color: string) => {
  const rgba = parseColor(color)!;
  return rgbToOklch(rgba[0], rgba[1], rgba[2])[0];
};

describe("mapa escuro a partir do estilo claro", () => {
  it("lê cores em hex, rgb(a) e hsl(a)", () => {
    assert.deepEqual(parseColor("#fff"), [255, 255, 255, 1]);
    assert.deepEqual(parseColor("#86366a"), [134, 54, 106, 1]);
    assert.deepEqual(parseColor("rgba(10, 20, 30, 0.5)"), [10, 20, 30, 0.5]);
    assert.deepEqual(parseColor("hsl(0, 100%, 50%)")?.map(Math.round), [255, 0, 0, 1]);
    assert.equal(parseColor("vermelho"), null);
  });

  it("ida e volta em OKLCH mantém a cor", () => {
    for (const hex of ["#86366a", "#f2efe9", "#1a73e8"]) {
      const [r, g, b] = parseColor(hex)!;
      assert.deepEqual(oklchToRgb(...rgbToOklch(r, g, b)), [r, g, b]);
    }
  });

  it("terreno claro fica escuro, rua branca fica mais clara que o terreno e texto escuro fica claro", () => {
    const terreno = darkColor("#f8f4f0", "area");
    const rua = darkColor("#ffffff", "linha");
    const texto = darkColor("#333333", "texto");
    assert.ok(L(terreno) < 0.38, terreno);
    assert.ok(L(rua) > L(terreno) + 0.15, `${rua} x ${terreno}`);
    assert.ok(L(texto) > 0.8, texto);
    assert.ok(L(darkColor("#ffffff", "contorno")) < 0.35);
  });

  it("mantém a transparência e ignora o que não é cor", () => {
    assert.match(darkColor("rgba(255, 255, 255, 0.4)", "area"), /^rgba\(\d+, \d+, \d+, 0\.4\)$/);
    assert.equal(darkColor("transparent", "area"), "transparent");
  });

  it("recolore cores soltas, dentro de expressões e de stops, e troca o fundo", () => {
    const style = darkMapStyle({
      version: 8,
      layers: [
        { id: "bg", type: "background", paint: { "background-color": "#f8f4f0" } },
        { id: "agua", type: "fill", paint: { "fill-color": "#aad3df", "fill-opacity": 0.8 } },
        { id: "rua", type: "line", paint: { "line-color": ["interpolate", ["linear"], ["zoom"], 5, "#ffffff", 14, "#fefefe"], "line-width": 2 } },
        { id: "nome", type: "symbol", paint: { "text-color": { stops: [[10, "#333333"]] }, "text-halo-color": "#ffffff" } },
        { id: "sem-paint", type: "symbol" },
      ],
    });
    assert.equal(style.layers[0].paint["background-color"], DARK_BACKGROUND);
    assert.ok(L(style.layers[1].paint["fill-color"]) < 0.5);
    assert.equal(style.layers[1].paint["fill-opacity"], 0.8);
    const linha = style.layers[2].paint["line-color"];
    assert.deepEqual(linha.slice(0, 3), ["interpolate", ["linear"], ["zoom"]]);
    assert.ok(L(linha[4]) > 0.55 && L(linha[4]) < 0.72);
    assert.ok(L(style.layers[3].paint["text-color"].stops[0][1]) > 0.8);
    assert.ok(L(style.layers[3].paint["text-halo-color"]) < 0.35);
    assert.equal(style.layers[4].paint, undefined);
  });
});
