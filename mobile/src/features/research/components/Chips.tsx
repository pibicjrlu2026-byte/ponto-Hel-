import { useRef, type ComponentRef } from "react";
import { Pressable, ScrollView, StyleSheet, Text } from "react-native";
import { useDragScroll } from "@/shared/hooks/useDragScroll";
import { webTransition } from "@/shared/ui/motion";
import { noSelect } from "@/shared/ui/noSelect";
import { fontSize, radius, spacing, usePalette } from "@/shared/ui/theme";

/** Filtros em pílula numa linha só, que desliza com o dedo, o mouse ou a roda. */
export function Chips<T extends string>({ items, value, onChange }: { items: readonly { id: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  const p = usePalette();
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const positions = useRef(new Map<string, number>());
  useDragScroll(scroller);
  return (
    <ScrollView ref={scroller} horizontal showsHorizontalScrollIndicator={false} accessibilityRole="tablist" style={styles.scroll} contentContainerStyle={styles.row}>
      {items.map((i) => {
        const on = i.id === value;
        return (
          <Pressable
            key={i.id}
            testID={`chip-${i.id}`}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onLayout={(e) => positions.current.set(i.id, e.nativeEvent.layout.x)}
            onPress={() => {
              onChange(i.id);
              scroller.current?.scrollTo?.({ x: Math.max(0, (positions.current.get(i.id) ?? 0) - 48), animated: true });
            }}
            style={({ pressed }) => [styles.chip, noSelect, webTransition("transform, background-color", 140), pressed && { transform: [{ scale: 0.95 }] }, { backgroundColor: on ? p.selected : p.unselected, borderColor: on ? p.selectedBorder : p.border, opacity: pressed ? 0.8 : 1 }]}
          >
            <Text numberOfLines={1} selectable={false} style={[styles.text, { color: on ? p.onSelected : p.text }]}>{i.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  // Sai até a borda da tela: a pílula cortada mostra que há mais para o lado.
  scroll: { flexGrow: 0, marginHorizontal: -spacing.lg },
  row: { flexDirection: "row", gap: spacing.xs, paddingHorizontal: spacing.lg },
  chip: { minHeight: 44, paddingHorizontal: spacing.md, borderRadius: radius.pill, borderWidth: 1, justifyContent: "center", flexShrink: 0 },
  text: { fontSize: fontSize.small, fontWeight: "700" },
});
