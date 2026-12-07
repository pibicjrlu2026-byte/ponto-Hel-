import { useColorScheme } from "react-native";

const light = {
  background: "#FFFFFF",
  surface: "#F4F4F6",
  text: "#1B1B1F",
  muted: "#5B5B66",
  primary: "#6B2D8F",
  onPrimary: "#FFFFFF",
  emergency: "#C62828",
  onEmergency: "#FFFFFF",
  border: "#DADAE0",
};

const dark: typeof light = {
  background: "#121214",
  surface: "#1E1E22",
  text: "#F2F2F5",
  muted: "#B4B4BE",
  primary: "#C9A2E6",
  onPrimary: "#1B1B1F",
  emergency: "#C62828",
  onEmergency: "#FFFFFF",
  border: "#33333A",
};

export type Palette = typeof light;

export function usePalette(): Palette {
  return useColorScheme() === "dark" ? dark : light;
}

/** Área de toque mínima e altura mínima dos botões principais (issue #72). */
export const MIN_TOUCH = 52;
