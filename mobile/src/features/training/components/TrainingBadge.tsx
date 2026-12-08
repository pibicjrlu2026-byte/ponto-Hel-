import { StyleSheet, Text, View } from "react-native";
import { radius, spacing, usePalette } from "@/shared/ui/theme";

/** Selo discreto de formação, usado no mapa público, em "Meu estabelecimento" e no resultado. */
export function TrainingBadge({ label }: { label: string }) {
  const palette = usePalette();
  return (
    <View testID="training-badge" accessible accessibilityLabel={label} style={[styles.badge, { borderColor: palette.primary, backgroundColor: palette.surface }]}>
      <Text style={[styles.text, { color: palette.primary }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignSelf: "flex-start", borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 4 },
  text: { fontSize: 14, fontWeight: "600" },
});
