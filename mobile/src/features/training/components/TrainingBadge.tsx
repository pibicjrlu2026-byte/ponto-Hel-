import { StyleSheet, Text, View } from "react-native";
import { radius, spacing, usePalette } from "@/shared/ui/theme";
import { HeloBadge } from "./HeloBadge";

/** Selo compacto de formação, usado no mapa público e em "Meu estabelecimento". */
export function TrainingBadge({ label }: { label: string }) {
  const p = usePalette();
  return (
    <View testID="training-badge" accessible accessibilityLabel={label} style={[styles.badge, { backgroundColor: p.primarySurface, borderColor: p.primary }]}>
      <HeloBadge icon="final" size={24} />
      <Text style={[styles.text, { color: p.primary }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingLeft: 4,
    paddingRight: spacing.sm,
    paddingVertical: 4,
    maxWidth: "100%",
  },
  text: { fontSize: 14, fontWeight: "700", flexShrink: 1 },
});
