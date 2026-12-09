import { DARK_BACKGROUND, darkColor, darkMapStyle, oklchToRgb, parseColor, rgbToOklch } from "../darkMapStyle";
import { __test } from "@/shared/ui/theme";

const L = (color: string) => {
  const rgba = parseColor(color)!;
  return rgbToOklch(rgba[0], rgba[1], rgba[2])[0];
};

describe("mapa escuro a partir do estilo claro (mesmo algoritmo do mapa web)", () => {
  it("lê hex, rgb(a) e hsl(a) e ignora o que não é cor", () => {
    expect(parseColor("#fff")).toEqual([255, 255, 255, 1]);
    expect(parseColor("rgba(10, 20, 30, 0.5)")).toEqual([10, 20, 30, 0.5]);
    expect(parseColor("hsl(0, 100%, 50%)")?.map(Math.round)).toEqual([255, 0, 0, 1]);
    expect(parseColor("transparent")).toBeNull();
  });

  it("ida e volta em OKLCH mantém a cor", () => {
    const [r, g, b] = parseColor("#86366a")!;
    expect(oklchToRgb(...rgbToOklch(r, g, b))).toEqual([r, g, b]);
  });

  it("terreno escuro, rua mais clara que o terreno, texto claro e contorno escuro", () => {
    expect(L(darkColor("#f8f4f0", "area"))).toBeLessThan(0.38);
    expect(L(darkColor("#ffffff", "linha"))).toBeGreaterThan(L(darkColor("#f8f4f0", "area")) + 0.15);
    expect(L(darkColor("#333333", "texto"))).toBeGreaterThan(0.8);
    expect(L(darkColor("#ffffff", "contorno"))).toBeLessThan(0.35);
  });

  it("recolore expressões e stops e troca o fundo", () => {
    const style = darkMapStyle({
      layers: [
        { type: "background", paint: { "background-color": "#f8f4f0" } },
        { type: "line", paint: { "line-color": ["interpolate", ["linear"], ["zoom"], 5, "#ffffff"], "line-width": 2 } },
        { type: "symbol", paint: { "text-color": { stops: [[10, "#333333"]] } } },
        { type: "symbol" },
      ],
    });
    const layers = style.layers as { paint?: Record<string, any> }[];
    expect(layers[0]!.paint!["background-color"]).toBe(DARK_BACKGROUND);
    expect(L(layers[1]!.paint!["line-color"][4])).toBeGreaterThan(0.55);
    expect(layers[1]!.paint!["line-width"]).toBe(2);
    expect(L(layers[2]!.paint!["text-color"].stops[0][1])).toBeGreaterThan(0.8);
    expect(layers[3]!.paint).toBeUndefined();
  });

  it("baixa o estilo claro uma vez e, sem internet, volta para o claro", async () => {
    __test.reset();
    const ok = jest.fn(async () => ({ ok: true, json: async () => ({ layers: [{ type: "background", paint: { "background-color": "#fff" } }] }) }));
    const style = (await __test.loadDarkStyle(ok as unknown as typeof fetch)) as unknown as { layers: { paint: Record<string, string> }[] };
    expect(style.layers[0]!.paint["background-color"]).toBe(DARK_BACKGROUND);
    await __test.loadDarkStyle(ok as unknown as typeof fetch);
    expect(ok).toHaveBeenCalledTimes(1);

    __test.reset();
    const offline = jest.fn(async () => Promise.reject(new Error("sem rede")));
    expect(await __test.loadDarkStyle(offline as unknown as typeof fetch)).toBe("https://tiles.openfreemap.org/styles/liberty");
  });
});
