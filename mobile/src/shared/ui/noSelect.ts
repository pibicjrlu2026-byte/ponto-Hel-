import { Platform, type ViewStyle } from "react-native";

const web = (style: Record<string, string>): ViewStyle => (Platform.OS === "web" ? (style as unknown as ViewStyle) : {});

/** Web (Safari do iPhone): tocar num botão não seleciona texto nem abre o menu de copiar. A rolagem segue funcionando. */
export const noSelect = web({ userSelect: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none", touchAction: "manipulation" });

/**
 * Só para teclas de segurar (o C da calculadora): o toque longo não pode virar
 * rolagem. Em botões comuns isso travaria a lista e os carrosséis.
 */
export const holdOnly = web({ userSelect: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none", touchAction: "none" });
