import { AA_TEXT_CONTRAST, contrastRatio } from "@/shared/a11y/contrast";
import { badgePalettes, calculatorPalette, palettes, type Palette } from "../theme";

type Pair = [keyof Palette, keyof Palette];

/** Todo texto que o app desenha sobre cada fundo. */
const TEXT_PAIRS: Pair[] = [
  ["text", "background"],
  ["text", "surface"],
  ["muted", "background"],
  ["muted", "surface"],
  ["onPrimary", "primary"],
  ["onEmergency", "emergency"],
  ["danger", "background"],
  ["danger", "surface"],
  ["primary", "background"],
  ["primary", "surface"],
  ["primary", "primarySurface"],
  ["text", "primarySurface"],
  ["muted", "primarySurface"],
  ["success", "successSurface"],
  ["text", "successSurface"],
  ["onSuccess", "success"],
  ["danger", "dangerSurface"],
  ["text", "dangerSurface"],
];

describe("contraste das cores (issues #54 e #73)", () => {
  it("calcula a razão da WCAG", () => {
    expect(contrastRatio("#FFFFFF", "#000000")).toBeCloseTo(21, 0);
    expect(contrastRatio("#777777", "#777777")).toBe(1);
    expect(() => contrastRatio("vermelho", "#000000")).toThrow();
  });

  for (const [name, palette] of Object.entries(palettes)) {
    it.each(TEXT_PAIRS)(`tema ${name}: %s sobre %s passa de 4,5:1`, (fg, bg) => {
      expect(contrastRatio(palette[fg], palette[bg])).toBeGreaterThanOrEqual(AA_TEXT_CONTRAST);
    });
  }

  it("botão de emergência tem texto branco e só o fundo vermelho nos dois temas", () => {
    expect(palettes.light.onEmergency).toBe("#FFFFFF");
    expect(palettes.dark.onEmergency).toBe("#FFFFFF");
    expect(palettes.dark.danger).not.toBe(palettes.dark.emergency);
  });

  it("calculadora do disfarce é legível", () => {
    const c = calculatorPalette;
    for (const bg of [c.background, c.key, c.operatorKey, c.clearKey]) expect(contrastRatio(c.text, bg)).toBeGreaterThanOrEqual(AA_TEXT_CONTRAST);
    for (const fg of [c.secondaryText, c.mutedText, c.error]) expect(contrastRatio(fg, c.background)).toBeGreaterThanOrEqual(AA_TEXT_CONTRAST);
  });

  it("emblemas da formação: glifo passa de 7:1 sobre o fundo (AAA, como pede o guia de badges)", () => {
    for (const theme of [badgePalettes.light, badgePalettes.dark]) {
      for (const kind of ["phase", "master", "final"] as const) {
        expect(contrastRatio(theme[kind].glyph, theme[kind].fill)).toBeGreaterThanOrEqual(7);
      }
      expect(contrastRatio(theme.locked.glyph, theme.locked.fill)).toBeGreaterThanOrEqual(AA_TEXT_CONTRAST);
    }
  });
});
