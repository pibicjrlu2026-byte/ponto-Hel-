const channel = (hex: string, offset: number) => {
  const c = parseInt(hex.slice(offset, offset + 2), 16) / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

function relativeLuminance(hex: string): number {
  const h = hex.replace("#", "");
  if (!/^[0-9a-fA-F]{6}$/.test(h)) throw new Error(`Cor inválida: ${hex}`);
  return 0.2126 * channel(h, 0) + 0.7152 * channel(h, 2) + 0.0722 * channel(h, 4);
}

/** Razão de contraste da WCAG 2.1 entre duas cores #RRGGBB. */
export function contrastRatio(foreground: string, background: string): number {
  const [a, b] = [relativeLuminance(foreground), relativeLuminance(background)].sort((x, y) => y - x) as [number, number];
  return (a + 0.05) / (b + 0.05);
}

/** Cor final de `color` (#RRGGBB ou rgba) sobre um fundo opaco. */
export function flatten(color: string, background: string): string {
  const m = /^rgba\((\d+), (\d+), (\d+), ([\d.]+)\)$/.exec(color);
  if (!m) return color;
  const alpha = Number(m[4]);
  const mix = [1, 2, 3].map((i) => Math.round(Number(m[i]) * alpha + parseInt(background.slice(i * 2 - 1, i * 2 + 1), 16) * (1 - alpha)));
  return `#${mix.map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

/** Mínimo da WCAG 2.1 AA para texto normal. */
export const AA_TEXT_CONTRAST = 4.5;
