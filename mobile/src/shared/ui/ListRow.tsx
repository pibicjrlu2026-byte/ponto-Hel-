import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { webTransition } from "./motion";
import { noSelect } from "./noSelect";
import { radius, spacing, usePalette } from "./theme";

/** Linha de lista: nome, resumo e, se houver o que fazer, um botão. Igual em usuárias e pontos. */
export function ListRow({ title, subtitle, action, onPress, testID, badge }: { title: string; subtitle: string; action?: string; onPress?: () => void; testID?: string; badge?: ReactNode }) {
  const p = usePalette();
  return (
    <View style={[styles.row, { borderBottomColor: p.divider }]}>
      <View style={styles.copy}>
        <Text numberOfLines={1} style={[styles.title, { color: p.text }]}>{title}</Text>
        <Text numberOfLines={2} style={[styles.subtitle, { color: p.muted }]}>{subtitle}</Text>
        {badge}
      </View>
      {action ? (
        <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={`${action} ${title}`} onPress={onPress} style={({ pressed }) => [styles.button, noSelect, webTransition("transform, background-color", 120), pressed && { transform: [{ scale: 0.95 }] }, { borderColor: p.border, backgroundColor: pressed ? p.primarySurface : "transparent" }]}>
          <Text selectable={false} style={[styles.action, { color: p.text }]}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingVertical: spacing.sm + 2, borderBottomWidth: StyleSheet.hairlineWidth },
  copy: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontSize: 17, fontWeight: "700" },
  subtitle: { fontSize: 14, lineHeight: 19 },
  button: { minHeight: 44, minWidth: 72, alignItems: "center", justifyContent: "center", borderWidth: 1, borderRadius: radius.md, paddingHorizontal: spacing.md },
  action: { fontSize: 14, fontWeight: "700" },
});
