import { StyleSheet, Text, View } from "react-native";
import { radius, spacing, usePalette } from "@/shared/ui/theme";
import { STATUS_TEXT, type RegistryStatus } from "../domain/registry";

const TONE = { pending: "warning", validated: "info", rejected: "danger", liberado: "success", bloqueado: "danger" } as const;

export function RegistryBadge({ status }: { status: RegistryStatus }) {
  const p = usePalette();
  const tone = TONE[status];
  return (
    <View style={[styles.badge, { backgroundColor: p[`${tone}Surface`] }]}>
      <Text style={[styles.text, { color: p[tone] }]}>{STATUS_TEXT[status]}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignSelf: "flex-start", borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 4 },
  text: { fontSize: 13, fontWeight: "700" },
});
