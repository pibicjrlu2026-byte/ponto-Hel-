import { StyleSheet, View } from "react-native";
import { calculatorPalette as c } from "@/shared/ui/theme";

/** Pontinhos de progresso: o atual é mais largo; os já feitos ficam acesos. */
export function PhaseDots({ at, total }: { at: number; total: number }) {
  return (
    <View style={styles.dots} accessible accessibilityLabel={`Passo ${at + 1} de ${total}`}>
      {Array.from({ length: total }, (_, i) => (
        <View key={i} style={[styles.dot, { backgroundColor: i <= at ? c.operatorKey : c.key, width: i === at ? 22 : 8 }]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  dots: { flexDirection: "row", gap: 6 },
  dot: { height: 8, borderRadius: 4 },
});
