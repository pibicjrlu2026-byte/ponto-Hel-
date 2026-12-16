import { ChevronLeft, ChevronRight } from "lucide-react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { radius, spacing, useIsDark, usePalette } from "./theme";

export function PaginationControl({ page, pages, onChange }: { page: number; pages: number; onChange: (page: number) => void }) {
  const p = usePalette();
  const dark = useIsDark();
  if (pages < 2) return null;
  return <View accessibilityRole="toolbar" style={styles.row}>
    <Pressable accessibilityRole="button" accessibilityLabel="Página anterior" disabled={page <= 1} onPress={() => onChange(page - 1)} style={styles.button}><ChevronLeft size={22} color={page <= 1 ? p.muted : p.text} /></Pressable>
    <View style={dark && [styles.pill, { backgroundColor: p.selected, borderColor: p.border }]}><Text style={[styles.label, { color: p.text }]}>{page} / {pages}</Text></View>
    <Pressable accessibilityRole="button" accessibilityLabel="Próxima página" disabled={page >= pages} onPress={() => onChange(page + 1)} style={styles.button}><ChevronRight size={22} color={page >= pages ? p.muted : p.text} /></Pressable>
  </View>;
}
const styles = StyleSheet.create({ row: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.lg, paddingVertical: spacing.sm }, button: { minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" }, pill: { minHeight: 32, paddingHorizontal: spacing.md, justifyContent: "center", borderWidth: 1, borderRadius: radius.pill }, label: { fontWeight: "700" } });
