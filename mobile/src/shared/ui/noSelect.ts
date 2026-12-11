import { Platform, type ViewStyle } from "react-native";

/**
 * Web (Safari do iPhone): segurar um botão não seleciona nada, não abre o menu
 * de copiar e não vira rolagem, então o toque longo chega ao fim.
 */
export const noSelect: ViewStyle =
  Platform.OS === "web" ? ({ userSelect: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none", touchAction: "none" } as unknown as ViewStyle) : {};
