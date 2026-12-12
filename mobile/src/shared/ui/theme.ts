import type { StyleSpecification } from "@maplibre/maplibre-react-native";
import { useEffect, useState } from "react";
import { useColorScheme } from "react-native";
import { darkMapStyle } from "@/shared/map/darkMapStyle";

/**
 * Cores do app (issue #54): fundo neutro e quente, um único tom de destaque
 * (ameixa/rosa) usado com parcimônia e vermelho só no fundo do botão de
 * emergência. Só rosa, violeta e vinho: "deu certo" é violeta, nada de verde. Cada par texto/fundo passa de 4,5:1 (teste em shared/ui/__tests__).
 * Modo escuro em camadas, sem preto puro: background < surface < elevated
 * (cartões sobre o mapa), com um leve tom de ameixa.
 */
const light = {
  background: "#FBF8F7",
  surface: "#F2EDEC",
  /** Cartões que flutuam sobre o mapa (painel do ponto, botão da conta). */
  elevated: "#FFFFFF",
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
  success: "#5B3A8A",
  onSuccess: "#FFFFFF",
  successSurface: "#EEE6F7",
  dangerSurface: "#FBE8E6",
};

const dark: typeof light = {
  background: "#1D191E",
  surface: "#28232A",
  elevated: "#332D36",
  text: "#F4EFF2",
  muted: "#C2B8C0",
  primary: "#EAB4D3",
  onPrimary: "#2A1022",
  emergency: "#B3261E",
  onEmergency: "#FFFFFF",
  danger: "#F2B8B5",
  border: "#433B46",
  location: "#8AB4F8",
  primarySurface: "#45293D",
  success: "#D2BDF2",
  onSuccess: "#24123D",
  successSurface: "#2E2140",
  dangerSurface: "#43221F",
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
  phase: { fill: "#2A1A24", ring: "#E4C5D6", glyph: "#F8C3DF" },
  master: { fill: "#24121D", ring: "#E4C5D6", glyph: "#F8C3DF", accent: "#E8B7A4" },
  final: { fill: "#4A1D37", ring: "#F8C3DF", glyph: "#FFFFFF" },
  locked: { fill: "#28232A", ring: "#433B46", glyph: "#C2B8C0" },
};

export type BadgePalette = typeof badgeLight;
export const badgePalettes = { light: badgeLight, dark: badgeDark } as const;

export function useBadgePalette(): BadgePalette {
  return useIsDark() ? badgeDark : badgeLight;
}

export const spacing = { xs: 6, sm: 10, md: 16, lg: 24 } as const;
const RADIUS_MD = 14;
/**
 * Raio concêntrico: um cartão com espaçamento interno `spacing.md` usa o raio dos
 * botões + o espaçamento, para as curvas de dentro e de fora ficarem paralelas.
 */
export const radius = { md: RADIUS_MD, lg: 20, xl: 28, card: RADIUS_MD + 16, pill: 999 } as const;
export const fontSize = { small: 14, body: 16, input: 17, button: 17, title: 28, cardTitle: 20, hero: 32 } as const;

/** Área de toque mínima e altura mínima dos botões principais (issue #72). */
export const MIN_TOUCH = 52;

export function useIsDark(): boolean {
  return useColorScheme() === "dark";
}

export function usePalette(): Palette {
  return useIsDark() ? dark : light;
}

/** Sombra dos cartões sobre o mapa; no escuro a profundidade vem da cor `elevated`. */
export const elevation = { card: 6 } as const;

const OPENFREEMAP_LIBERTY = "https://tiles.openfreemap.org/styles/liberty";

type MapStyle = string | StyleSpecification;
let darkStyle: Promise<MapStyle> | null = null;

/** Baixa o "liberty" uma vez e recolore para o escuro; sem internet, fica o claro. */
function loadDarkStyle(fetcher: typeof fetch = fetch): Promise<MapStyle> {
  darkStyle ??= fetcher(OPENFREEMAP_LIBERTY)
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
    .then((json: StyleSpecification) => darkMapStyle(json as unknown as { layers?: { type: string; paint?: Record<string, unknown> }[] }) as unknown as MapStyle)
    .catch(() => {
      darkStyle = null;
      return OPENFREEMAP_LIBERTY;
    });
  return darkStyle;
}

/**
 * Estilo do mapa OpenStreetMap (OpenFreeMap, sem chave): o "liberty" no claro e o
 * mesmo "liberty" recolorido no escuro (o "dark" pronto do OpenFreeMap é quase preto).
 */
export function useMapStyle(): MapStyle {
  const dark = useIsDark();
  const [style, setStyle] = useState<MapStyle>(OPENFREEMAP_LIBERTY);
  useEffect(() => {
    let alive = true;
    if (!dark) {
      setStyle(OPENFREEMAP_LIBERTY);
      return;
    }
    void loadDarkStyle().then((s) => alive && setStyle(s));
    return () => {
      alive = false;
    };
  }, [dark]);
  return style;
}

export const __test = { loadDarkStyle, reset: () => (darkStyle = null) };

/**
 * Profundidade dos cartões e menus: sombra em tom de vinho, suave, no claro e
 * no escuro (no escuro o cartão também fica mais claro que o fundo).
 */
export const depth = {
  shadowColor: "#4A1937",
  shadowOpacity: 0.12,
  shadowRadius: 14,
  shadowOffset: { width: 0, height: 6 },
  elevation: 4,
} as const;
