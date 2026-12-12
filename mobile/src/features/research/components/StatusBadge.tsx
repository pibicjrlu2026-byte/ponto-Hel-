import { StyleSheet, Text, View } from "react-native";
import { radius, spacing, usePalette } from "@/shared/ui/theme";
import { STATUS_BADGE, type Company } from "../domain/companies";

/** Selo ativo (vinho), pendente (rosa claro) ou bloqueado (vermelho). */
export function StatusBadge({ status }: { status: Company["status"] }) {
  const p = usePalette();
  const bg = status === "liberado" ? p.primary : status === "pending" ? p.primarySurface : p.dangerSurface;
  const fg = status === "liberado" ? p.onPrimary : status === "pending" ? p.text : p.danger;
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={[styles.text, { color: fg }]}>{STATUS_BADGE[status]}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignSelf: "flex-start", borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 4 },
  text: { fontSize: 13, fontWeight: "700" },
});
