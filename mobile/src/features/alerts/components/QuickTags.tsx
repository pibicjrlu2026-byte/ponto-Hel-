import { Pressable, StyleSheet, Text, View } from "react-native";
import { noSelect } from "@/shared/ui/noSelect";
import { radius, spacing, usePalette } from "@/shared/ui/theme";
import { toggleTag } from "../domain/history";

/** Respostas rápidas que entram e saem do texto com um toque. */
export function QuickTags({ tags, value, onChange }: { tags: readonly string[]; value: string; onChange: (value: string) => void }) {
  const p = usePalette();
  if (!tags.length) return null;
  return (
    <View style={styles.chips}>
      {tags.map((tag) => {
        const on = value.includes(tag);
        return (
          <Pressable
            key={tag}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
            onPress={() => onChange(toggleTag(value, tag))}
            style={[styles.chip, noSelect, { backgroundColor: on ? p.primary : p.primarySurface }]}
          >
            <Text selectable={false} style={[styles.chipText, { color: on ? p.onPrimary : p.text }]}>{tag}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
  chip: { borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 8 },
  chipText: { fontSize: 14, fontWeight: "600" },
});
