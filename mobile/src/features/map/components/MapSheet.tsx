import type { ReactNode } from "react";
import { ScrollView, StyleSheet, useWindowDimensions, View, type LayoutChangeEvent } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { elevation, radius, spacing, useIsDark, usePalette } from "@/shared/ui/theme";

/** Fração máxima da altura da tela que o painel pode cobrir, mesmo com fonte grande. */
const MAX_SCREEN_SHARE = 0.45;

type Props = { children: ReactNode; footer: ReactNode; onHeightChange: (height: number) => void };

/**
 * Painel sobre o mapa. Nunca passa de 45% da tela: com fonte grande, o
 * conteúdo rola dentro dele e o rodapé (emergência) continua sempre visível.
 */
export function MapSheet({ children, footer, onHeightChange }: Props) {
  const palette = usePalette();
  const dark = useIsDark();
  const { height } = useWindowDimensions();
  const onLayout = (e: LayoutChangeEvent) => onHeightChange(e.nativeEvent.layout.height);

  return (
    <SafeAreaView edges={["bottom"]} style={styles.anchor} pointerEvents="box-none">
      <View onLayout={onLayout} style={[styles.sheet, { backgroundColor: palette.elevated, borderColor: dark ? palette.border : "transparent", maxHeight: height * MAX_SCREEN_SHARE }]}>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
          {children}
        </ScrollView>
        <View style={styles.footer}>{footer}</View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  anchor: { position: "absolute", left: 0, right: 0, bottom: 0 },
  // Raio concêntrico com os botões de dentro; sombra no claro, borda clara no escuro.
  sheet: {
    margin: spacing.sm,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.md,
    gap: spacing.sm,
    elevation: elevation.card,
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 },
  },
  scroll: { flexGrow: 0 },
  content: { gap: spacing.sm },
  footer: { gap: spacing.sm, paddingTop: spacing.xs },
});
