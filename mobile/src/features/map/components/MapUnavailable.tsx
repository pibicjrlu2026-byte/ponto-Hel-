import { StyleSheet, View } from "react-native";
import { ErrorState } from "@/shared/ui/StatePanel";
import { spacing, usePalette } from "@/shared/ui/theme";
import type { EdgePadding } from "./types";

type Props = { padding: EdgePadding; onRetry?: () => void };

/** O Google Maps é o único mapa do app: se ele não abre, a tela avisa e a lista de pontos segue funcionando. */
export function MapUnavailable({ padding, onRetry }: Props) {
  const palette = usePalette();
  return (
    <View style={[StyleSheet.absoluteFill, styles.area, { backgroundColor: palette.background, paddingTop: padding.top, paddingBottom: padding.bottom }]}>
      <ErrorState
        testID="mapa-indisponivel"
        title="O Google Maps não abriu"
        message={onRetry ? "Confira a internet e tente de novo. A lista de pontos continua funcionando." : "A lista de pontos continua funcionando."}
        onRetry={onRetry}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  area: { justifyContent: "center", paddingHorizontal: spacing.md },
});
