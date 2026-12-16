import type { StyleSpecification } from "@maplibre/maplibre-react-native";
import { useEffect, useState } from "react";
import { useColorScheme, type ViewStyle } from "react-native";
import { darkMapStyle } from "@/shared/map/darkMapStyle";

/**
 * Cores do app (issue #54): fundo neutro e quente, ameixa/rosa como cor da
 * marca e vermelho só no fundo do botão de emergência. Para o app não ficar
 * num tom só, cada tipo de informação tem a sua cor: verde = certo/ativo/
 * concluído, azul = informação e pedidos, âmbar = pendente/atenção, verde-água
 * = acolhimento. Cada par texto/fundo passa de 4,5:1 (teste em shared/ui/__tests__).
 * Modo escuro em camadas, sem preto puro: background < surface < elevated
 * (cartões sobre o mapa), com um leve tom de ameixa. Nele, bordas e avisos são
 * transparentes (cor a 12%, borda a 30%), para acompanhar a camada em que estão.
 */
const light = {
  background: "#FBF8F7",
  surface: "#F2EDEC",
  /** Nível 2: cartões elevados e controles selecionáveis. */
  surface2: "#FAF7F9",
  /** Nível 3: diálogos e folhas sobrepostas. */
  surface3: "#FFFFFF",
  /** Cartões que flutuam sobre o mapa (painel do ponto, botão da conta). */
  elevated: "#FFFFFF",
  footer: "#F2EDEC",
  text: "#231E22",
  muted: "#5F5660",
  primary: "#86366A",
  onPrimary: "#FFFFFF",
  emergency: "#B3261E",
  onEmergency: "#FFFFFF",
  danger: "#9C2A22",
  border: "#DDD5D6",
  divider: "#DDD5D6",
  focusBorder: "#86366A",
  placeholder: "#5F5660",
  disabledSurface: "#ECE8E8",
  disabledText: "#4F474F",
  location: "#1A73E8",
  primarySurface: "#F6E8F0",
  success: "#1B6B3F",
  onSuccess: "#FFFFFF",
  successSurface: "#E3F3E8",
  dangerSurface: "#FBE8E6",
  info: "#1D5A9E",
  infoSurface: "#E5EEF9",
  warning: "#8A5300",
  warningSurface: "#FDF0D8",
  teal: "#0E6B63",
  tealSurface: "#DDF1EE",
  /** Campos: digitável (claro, com borda forte) e bloqueado (cinza, tracejado). */
  inputBackground: "#FFFFFF",
  inputBorder: "#9C8F98",
  lockedBackground: "#ECE8E8",
  lockedText: "#4F474F",
  /** Contorno de controle vazio (caixa de marcar, estrela, alça da folha): precisa ser visto. */
  controlOutline: "#DDD5D6",
  /** Item ativo de abas, filtros e páginas. No escuro é uma superfície elevada, não a cor cheia. */
  unselected: "#FFFFFF",
  selected: "#86366A",
  onSelected: "#FFFFFF",
  selectedBorder: "#86366A",
  dotIdle: "#DDD5D6",
  /** Cartão grande de destaque. */
  hero: "#86366A",
  onHero: "#FFFFFF",
  /** Confirmar algo que desativa ou apaga. O vermelho de emergência é só do pedido de ajuda. */
  destructive: "#B3261E",
  onDestructive: "#FFFFFF",
  primaryBorder: "#86366A",
  successBorder: "#1B6B3F",
  dangerBorder: "#9C2A22",
};

const dark: typeof light = {
  background: "#1D191E",
  surface: "#28232A",
  surface2: "#332D36",
  surface3: "#403942",
  elevated: "#38313A",
  footer: "#2D2730",
  text: "#F4EFF2",
  muted: "#C2B8C0",
  primary: "#EAB4D3",
  onPrimary: "#2A1022",
  emergency: "#B3261E",
  onEmergency: "#FFFFFF",
  danger: "#F2B8B5",
  border: "rgba(244, 239, 242, 0.12)",
  divider: "rgba(244, 239, 242, 0.06)",
  focusBorder: "#EAB4D3",
  placeholder: "#C2B8C0",
  disabledSurface: "#38313A",
  disabledText: "#C2B8C0",
  location: "#8AB4F8",
  primarySurface: "#45293D",
  success: "#8FD6A8",
  onSuccess: "#0B2A17",
  successSurface: "rgba(143, 214, 168, 0.12)",
  dangerSurface: "rgba(242, 184, 181, 0.12)",
  info: "#A4C6F2",
  infoSurface: "rgba(164, 198, 242, 0.12)",
  warning: "#F0C470",
  warningSurface: "rgba(240, 196, 112, 0.12)",
  teal: "#82D3C9",
  tealSurface: "rgba(130, 211, 201, 0.12)",
  inputBackground: "#332D36",
  inputBorder: "#8C8090",
  lockedBackground: "#241F26",
  lockedText: "#B8AEB6",
  controlOutline: "#8C8090",
  unselected: "#28232A",
  selected: "#403942",
  onSelected: "#F4EFF2",
  selectedBorder: "rgba(234, 180, 211, 0.6)",
  dotIdle: "rgba(244, 239, 242, 0.2)",
  hero: "#45293D",
  onHero: "#F4EFF2",
  destructive: "#F2B8B5",
  onDestructive: "#3B1210",
  primaryBorder: "rgba(234, 180, 211, 0.3)",
  successBorder: "rgba(143, 214, 168, 0.3)",
  dangerBorder: "rgba(242, 184, 181, 0.3)",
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

/** Cartões e menus em relevo no claro: sombra suave em tom de vinho. */
const lightDepth: ViewStyle = { shadowColor: "#4A1937", shadowOpacity: 0.12, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 4 };
/** No escuro a sombra some no fundo: um brilho leve em volta e um fio de luz na borda de cima. */
const darkDepth: ViewStyle = { boxShadow: "0 0 12px rgba(255, 255, 255, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.07)" };
const darkFocus: ViewStyle = { boxShadow: "0 0 12px rgba(234, 180, 211, 0.16)" };

export const useDepth = (): ViewStyle => (useIsDark() ? darkDepth : lightDepth);
/** Brilho do campo em foco, só no escuro. */
export const useFocusGlow = (): ViewStyle | null => (useIsDark() ? darkFocus : null);
