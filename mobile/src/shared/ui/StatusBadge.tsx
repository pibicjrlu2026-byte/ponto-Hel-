import { StyleSheet, Text, View } from "react-native";
import { noSelect } from "./noSelect";
import { radius, spacing, usePalette } from "./theme";

export type BadgeTone = "success" | "danger" | "warning" | "info" | "neutral";

/** Etiqueta colorida de situação. */
export function StatusBadge({ text, tone, testID }: { text: string; tone: BadgeTone; testID?: string }) {
  const p = usePalette();
  const [surface, ink] = tone === "neutral" ? [p.disabledSurface, p.disabledText] : [p[`${tone}Surface`], p[tone]];
  return (
    <View style={[styles.badge, { backgroundColor: surface }]}>
      <Text testID={testID} selectable={false} style={[styles.text, noSelect, { color: ink }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignSelf: "flex-start", borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 4 },
  text: { fontSize: 13, fontWeight: "700" },
});
