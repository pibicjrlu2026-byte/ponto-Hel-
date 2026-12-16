import { LocateFixed } from "lucide-react-native";
import { Pressable, StyleSheet, Text } from "react-native";
import { noSelect } from "@/shared/ui/noSelect";
import { Enter } from "@/shared/ui/motion";
import { MIN_TOUCH, radius, spacing, useDepth, usePalette } from "@/shared/ui/theme";

/** Aparece logo acima do painel quando o mapa se afastou da pessoa; um toque traz o mapa de volta. */
export function RecenterButton({ bottom, onPress }: { bottom: number; onPress: () => void }) {
  const p = usePalette();
  const depth = useDepth();
  return (
    <Enter style={[styles.anchor, { bottom }]}>
      <Pressable
        testID="map-recenter"
        accessibilityRole="button"
        accessibilityLabel="Centralizar o mapa em mim"
        onPress={onPress}
        style={({ pressed }) => [styles.button, depth, noSelect, { backgroundColor: p.elevated, borderColor: p.border, transform: [{ scale: pressed ? 0.96 : 1 }] }]}
      >
        <LocateFixed size={20} color={p.location} />
        <Text selectable={false} style={[styles.label, { color: p.text }]}>Centralizar em mim</Text>
      </Pressable>
    </Enter>
  );
}

const styles = StyleSheet.create({
  anchor: { position: "absolute", right: spacing.md },
  button: { minHeight: MIN_TOUCH, flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radius.pill, borderWidth: StyleSheet.hairlineWidth },
  label: { fontSize: 15, fontWeight: "600" },
});
