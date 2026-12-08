import { useColorScheme } from "react-native";

/**
 * Cores do app (issue #54): fundo neutro e quente, um único tom de destaque
 * (ameixa/rosa) usado com parcimônia e vermelho só no fundo do botão de
 * emergência. Cada par texto/fundo passa de 4,5:1 (teste em shared/ui/__tests__).
 */
const light = {
  background: "#FBF8F7",
  surface: "#F2EDEC",
  text: "#231E22",
  muted: "#5F5660",
  primary: "#86366A",
  onPrimary: "#FFFFFF",
  emergency: "#B3261E",
  onEmergency: "#FFFFFF",
  danger: "#9C2A22",
  border: "#DDD5D6",
  location: "#1A73E8",
  primarySurface: "#F6E8F0",
  success: "#1B6B3E",
  onSuccess: "#FFFFFF",
  successSurface: "#E2F3E8",
  dangerSurface: "#FBE8E6",
};

const dark: typeof light = {
  background: "#141215",
  surface: "#211E23",
  text: "#F3EEF1",
  muted: "#B8AEB6",
  primary: "#E2A9C9",
  onPrimary: "#2A1022",
  emergency: "#B3261E",
  onEmergency: "#FFFFFF",
  danger: "#F2B8B5",
  border: "#38323A",
  location: "#8AB4F8",
  primarySurface: "#3A2434",
  success: "#8FD9AE",
  onSuccess: "#0E2416",
  successSurface: "#16301F",
  dangerSurface: "#3B1E1C",
};

export type Palette = typeof light;
export const palettes = { light, dark } as const;

/**
 * A calculadora do disfarce tem sempre o mesmo visual, nos dois temas,
 * para parecer um app de calculadora comum.
 */
export const calculatorPalette = {
  background: "#1C1C1E",
  key: "#333336",
  operatorKey: "#B05400",
  clearKey: "#5C5C60",
  text: "#FFFFFF",
  secondaryText: "#D8D8DE",
  mutedText: "#B4B4BE",
  error: "#FFB4AB",
};

/**
 * Emblemas da formação ("Sistema de Badges e Formação — Protocolo Ponto Helô"):
 * medalhas circulares sem texto, fase em rosa suave com traço ameixa, emblema
 * mestre em ameixa profundo. Glifo x fundo passa de 7:1 (teste em theme.test.ts).
 */
const badgeLight = {
  phase: { fill: "#F6E6EF", ring: "#7A2E5B", glyph: "#7A2E5B" },
  master: { fill: "#4A1937", ring: "#F6E6EF", glyph: "#F6E6EF", accent: "#D9A48F" },
  final: { fill: "#7A2E5B", ring: "#E4C5D6", glyph: "#F6E6EF" },
  locked: { fill: "#FAFAFC", ring: "#DDD5D6", glyph: "#5F5660" },
};

const badgeDark: typeof badgeLight = {
  phase: { fill: "#1C1017", ring: "#E4C5D6", glyph: "#F8C3DF" },
  master: { fill: "#0E060B", ring: "#E4C5D6", glyph: "#F8C3DF", accent: "#E8B7A4" },
  final: { fill: "#341226", ring: "#F8C3DF", glyph: "#FFFFFF" },
  locked: { fill: "#211E23", ring: "#38323A", glyph: "#B8AEB6" },
};

export type BadgePalette = typeof badgeLight;
export const badgePalettes = { light: badgeLight, dark: badgeDark } as const;

export function useBadgePalette(): BadgePalette {
  return useIsDark() ? badgeDark : badgeLight;
}

export const spacing = { xs: 6, sm: 10, md: 16, lg: 24 } as const;
export const radius = { md: 14, lg: 20, xl: 28, pill: 999 } as const;
export const fontSize = { small: 14, body: 16, input: 17, button: 17, title: 28, cardTitle: 20, hero: 32 } as const;

/** Área de toque mínima e altura mínima dos botões principais (issue #72). */
export const MIN_TOUCH = 52;

export function useIsDark(): boolean {
  return useColorScheme() === "dark";
}

export function usePalette(): Palette {
  return useIsDark() ? dark : light;
}

const OPENFREEMAP_STYLES = { light: "https://tiles.openfreemap.org/styles/liberty", dark: "https://tiles.openfreemap.org/styles/dark" };

/** Estilos do OpenFreeMap (OpenStreetMap): claro e escuro, sem chave. */
export function useMapStyle(): string {
  return useIsDark() ? OPENFREEMAP_STYLES.dark : OPENFREEMAP_STYLES.light;
}
