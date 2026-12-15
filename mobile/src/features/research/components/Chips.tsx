import { Pressable, ScrollView, StyleSheet, Text } from "react-native";
import { noSelect } from "@/shared/ui/noSelect";
import { fontSize, radius, spacing, usePalette } from "@/shared/ui/theme";

/** Filtros em pílula (um selecionado). */
export function Chips<T extends string>({ items, value, onChange }: { items: { id: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  const p = usePalette();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="tablist" contentContainerStyle={styles.row}>
      {items.map((i) => {
        const on = i.id === value;
        return (
          <Pressable
            key={i.id}
            testID={`chip-${i.id}`}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(i.id)}
            style={[styles.chip, noSelect, { backgroundColor: on ? p.primary : p.elevated, borderColor: on ? p.primary : p.primarySurface }]}
          >
            <Text selectable={false} style={[styles.text, { color: on ? p.onPrimary : p.text }]}>{i.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: spacing.xs, paddingRight: spacing.sm },
  chip: { minHeight: 36, paddingHorizontal: spacing.md, borderRadius: radius.pill, borderWidth: 1, justifyContent: "center" },
  text: { fontSize: fontSize.small, fontWeight: "700" },
});
