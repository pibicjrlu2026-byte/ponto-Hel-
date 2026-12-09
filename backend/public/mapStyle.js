// @ts-check
/**
 * Mapa escuro feito a partir do estilo claro "liberty" do OpenFreeMap.
 * O estilo "dark" pronto é quase preto: no zoom de rua as ruas e os nomes somem.
 * Aqui cada cor do estilo claro é recalculada em OKLCH:
 * - áreas (terreno, parques, prédios, água) ficam escuras, com um leve tom de ameixa;
 * - ruas e linhas ficam mais claras que o fundo, para a malha continuar legível;
 * - textos ficam claros e o contorno dos textos, escuro.
 */

/** Fundo do mapa: mesmo tom da página no modo escuro (--superficie). */
export const DARK_BACKGROUND = "#383135";

const HUE_NEUTRO = 340; // ameixa, o tom do projeto
const CROMA_NEUTRO = 0.012;

/**
 * @param {string} value
 * @returns {[number, number, number, number] | null} r, g, b em 0–255 e alfa em 0–1
 */
export function parseColor(value) {
  const s = value.trim().toLowerCase();
  const hex = /^#([0-9a-f]{3,8})$/.exec(s)?.[1];
  if (hex !== undefined) {
    const h = hex.length === 3 || hex.length === 4 ? [...hex].map((c) => c + c).join("") : hex;
    if (h.length !== 6 && h.length !== 8) return null;
    const n = (/** @type {number} */ i) => parseInt(h.slice(i, i + 2), 16);
    return [n(0), n(2), n(4), h.length === 8 ? n(6) / 255 : 1];
  }
  const rgb = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+%?))?\s*\)$/.exec(s);
  if (rgb) return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3]), alpha(rgb[4])];
  const hsl = /^hsla?\(\s*([\d.]+)(?:deg)?[\s,]+([\d.]+)%[\s,]+([\d.]+)%(?:[\s,/]+([\d.]+%?))?\s*\)$/.exec(s);
  if (hsl) return [...hslToRgb(Number(hsl[1]), Number(hsl[2]) / 100, Number(hsl[3]) / 100), alpha(hsl[4])];
  return null;
}

/** @param {string | undefined} a */
function alpha(a) {
  if (a === undefined) return 1;
  return a.endsWith("%") ? parseFloat(a) / 100 : parseFloat(a);
}

/**
 * @param {number} h @param {number} s @param {number} l
 * @returns {[number, number, number]}
 */
function hslToRgb(h, s, l) {
  const k = (/** @type {number} */ n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (/** @type {number} */ n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0) * 255, f(8) * 255, f(4) * 255];
}

const toLinear = (/** @type {number} */ c) => {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
const fromLinear = (/** @type {number} */ v) => {
  const c = v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055;
  return Math.round(Math.min(1, Math.max(0, c)) * 255);
};

/**
 * @param {number} r @param {number} g @param {number} b
 * @returns {[number, number, number]} L (0–1), C, h em graus
 */
export function rgbToOklch(r, g, b) {
  const [lr, lg, lb] = [toLinear(r), toLinear(g), toLinear(b)];
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const h = (Math.atan2(B, A) * 180) / Math.PI;
  return [L, Math.hypot(A, B), h < 0 ? h + 360 : h];
}

/**
 * @param {number} L @param {number} C @param {number} h
 * @returns {[number, number, number]}
 */
export function oklchToRgb(L, C, h) {
  const rad = (h * Math.PI) / 180;
  const A = C * Math.cos(rad);
  const B = C * Math.sin(rad);
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return [
    fromLinear(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    fromLinear(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    fromLinear(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}

/** @typedef {"area" | "linha" | "texto" | "contorno"} Papel */

/**
 * Nova luminosidade (OKLCH) para cada papel da cor no mapa.
 * @param {Papel} papel
 * @param {number} L
 */
export function darkLightness(papel, L) {
  switch (papel) {
    case "area":
      return 0.31 + (1 - L) * 0.4; // terreno claro (≈0,95) vira ≈0,33; água e parques um pouco acima
    case "linha":
      return 0.44 + L * 0.22; // rua branca ≈0,66, contorno de rua mais escuro
    case "texto":
      return Math.max(0.84, 0.95 - L * 0.15);
    case "contorno":
      return 0.3;
  }
}

/**
 * @param {string} color
 * @param {Papel} papel
 * @returns {string}
 */
export function darkColor(color, papel) {
  const rgba = parseColor(color);
  if (!rgba) return color;
  const [r, g, b, a] = rgba;
  const [L, C, h] = rgbToOklch(r, g, b);
  const neutro = C < 0.03;
  // Ruas com pouca cor (as amarelas do estilo claro ficavam cor de oliva no escuro).
  const croma = neutro ? CROMA_NEUTRO : Math.min(C * 0.6, papel === "linha" ? 0.04 : 0.09);
  const [nr, ng, nb] = oklchToRgb(darkLightness(papel, L), croma, neutro ? HUE_NEUTRO : h);
  return a < 1 ? `rgba(${nr}, ${ng}, ${nb}, ${+a.toFixed(3)})` : `#${[nr, ng, nb].map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

/**
 * Recolore toda string de cor dentro de um valor de paint (cores soltas ou dentro de expressões).
 * @param {any} value @param {Papel} papel
 * @returns {any}
 */
function mapValue(value, papel) {
  if (typeof value === "string") return darkColor(value, papel);
  if (Array.isArray(value)) return value.map((v) => mapValue(v, papel));
  if (value && typeof value === "object") {
    if (Array.isArray(value.stops)) return { ...value, stops: value.stops.map((/** @type {[any, any]} */ [z, v]) => [z, mapValue(v, papel)]) };
    return value;
  }
  return value;
}

/**
 * @param {string} prop @param {string} layerType
 * @returns {Papel}
 */
function papelDe(prop, layerType) {
  if (prop.endsWith("halo-color")) return "contorno";
  if (prop === "text-color" || prop === "icon-color") return "texto";
  if (layerType === "line") return "linha";
  return "area";
}

/**
 * @param {any} style estilo MapLibre claro (JSON do "liberty")
 * @returns {any} cópia com as cores do modo escuro
 */
export function darkMapStyle(style) {
  const layers = (style.layers ?? []).map((/** @type {any} */ layer) => {
    if (layer.type === "background") {
      return { ...layer, paint: { ...layer.paint, "background-color": DARK_BACKGROUND } };
    }
    if (!layer.paint) return layer;
    /** @type {Record<string, unknown>} */
    const paint = {};
    for (const [prop, value] of Object.entries(layer.paint)) {
      paint[prop] = prop.endsWith("-color") ? mapValue(value, papelDe(prop, layer.type)) : value;
    }
    return { ...layer, paint };
  });
  return { ...style, layers };
}
