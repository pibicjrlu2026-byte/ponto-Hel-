import type { ReactNode } from "react";
import { ScrollView, StyleSheet, useWindowDimensions, View, type LayoutChangeEvent } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { radius, spacing, useDepth, useIsDark, usePalette } from "@/shared/ui/theme";

/** Fração máxima da altura da tela que o painel pode cobrir, mesmo com fonte grande. */
const MAX_SCREEN_SHARE = 0.45;
/** Com alerta ativo, o código, a rota e as ações precisam caber sem rolar. */
const ACTIVE_SCREEN_SHARE = 0.6;

type Props = { active?: boolean; children: ReactNode; footer: ReactNode; onHeightChange: (height: number) => void };

/**
 * Painel sobre o mapa. Nunca passa de 45% da tela (60% com alerta ativo): com fonte grande, o
 * conteúdo rola dentro dele e o rodapé (emergência) continua sempre visível.
 */
export function MapSheet({ active = false, children, footer, onHeightChange }: Props) {
  const palette = usePalette();
  const dark = useIsDark();
  const depth = useDepth();
  const { height } = useWindowDimensions();
  const onLayout = (e: LayoutChangeEvent) => onHeightChange(e.nativeEvent.layout.height);

  return (
    <SafeAreaView edges={["bottom"]} style={styles.anchor} pointerEvents="box-none">
      <View onLayout={onLayout} style={[styles.sheet, depth, { backgroundColor: palette.elevated, borderColor: dark ? palette.border : "transparent", maxHeight: height * (active ? ACTIVE_SCREEN_SHARE : MAX_SCREEN_SHARE) }]}>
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
  // Raio concêntrico com os botões de dentro; sombra no claro, fio de luz no escuro.
  sheet: {
    margin: spacing.sm,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.md,
    gap: spacing.sm,
  },
  scroll: { flexGrow: 0 },
  content: { gap: spacing.sm },
  footer: { gap: spacing.sm, paddingTop: spacing.xs },
});
