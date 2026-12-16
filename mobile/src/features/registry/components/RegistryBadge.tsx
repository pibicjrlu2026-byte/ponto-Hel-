import { StyleSheet, Text, View } from "react-native";
import { radius, spacing, usePalette } from "@/shared/ui/theme";
import { statusOf, type RegistryItem } from "../domain/registry";

export function RegistryBadge({ item }: { item: RegistryItem }) {
  const p = usePalette();
  const { text, tone } = statusOf(item);
  return (
    <View style={[styles.badge, { backgroundColor: p[`${tone}Surface`] }]}>
      <Text style={[styles.text, { color: p[tone] }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignSelf: "flex-start", borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 4 },
  text: { fontSize: 13, fontWeight: "700" },
});
