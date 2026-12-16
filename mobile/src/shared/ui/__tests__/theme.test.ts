import { AA_TEXT_CONTRAST, contrastRatio, flatten } from "@/shared/a11y/contrast";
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
  ["info", "infoSurface"],
  ["warning", "warningSurface"],
  ["teal", "tealSurface"],
  ["text", "inputBackground"],
  ["lockedText", "lockedBackground"],
  ["disabledText", "disabledSurface"],
  ["placeholder", "inputBackground"],
  ["focusBorder", "inputBackground"],
  ["danger", "dangerSurface"],
  ["text", "dangerSurface"],
  ["text", "elevated"],
  ["muted", "elevated"],
  ["primary", "elevated"],
  ["danger", "elevated"],
  ["text", "surface3"],
  ["muted", "surface3"],
  ["danger", "surface3"],
  ["onSelected", "selected"],
  ["text", "unselected"],
  ["onHero", "hero"],
  ["onDestructive", "destructive"],
];

describe("contraste das cores (issues #54 e #73)", () => {
  it("calcula a razão da WCAG", () => {
    expect(contrastRatio("#FFFFFF", "#000000")).toBeCloseTo(21, 0);
    expect(contrastRatio("#777777", "#777777")).toBe(1);
    expect(() => contrastRatio("vermelho", "#000000")).toThrow();
  });

  for (const [name, palette] of Object.entries(palettes)) {
    it.each(TEXT_PAIRS)(`tema ${name}: %s sobre %s passa de 4,5:1`, (fg, bg) => {
      // Fundo translúcido: vale sobre qualquer camada em que ele pode cair.
      for (const layer of ["background", "surface", "surface2", "elevated", "surface3"] as const) {
        expect(contrastRatio(palette[fg], flatten(palette[bg], palette[layer]))).toBeGreaterThanOrEqual(AA_TEXT_CONTRAST);
      }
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

/** Luminância relativa (WCAG) de uma cor #RRGGBB. */
function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

describe("modo escuro em camadas, sem preto puro", () => {
  it("background < surface < elevated, e o fundo não é preto", () => {
    const d = palettes.dark;
    expect(luminance(d.background)).toBeLessThan(luminance(d.surface));
    expect(luminance(d.surface)).toBeLessThan(luminance(d.elevated));
    expect(luminance(d.background)).toBeGreaterThan(0.008);
  });

  it("avisos são translúcidos, com borda a 30%, e o item ativo não usa a cor cheia", () => {
    const d = palettes.dark;
    for (const tone of ["success", "danger", "info", "warning", "teal"] as const) expect(d[`${tone}Surface`]).toMatch(/, 0\.12\)$/);
    for (const border of [d.successBorder, d.dangerBorder, d.primaryBorder]) expect(border).toMatch(/, 0\.3\)$/);
    expect(d.selected).toBe(d.surface3);
  });

  it("emblemas no escuro também saem do preto", () => {
    for (const kind of ["phase", "master", "final", "locked"] as const) expect(luminance(badgePalettes.dark[kind].fill)).toBeGreaterThan(0.006);
  });
});

