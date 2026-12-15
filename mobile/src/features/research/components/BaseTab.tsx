import { Building2, CircleCheck, Clock, Ban, type LucideIcon } from "lucide-react-native";
import { useRouter } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { InsightsPanel } from "@/features/insights/components/InsightsPanel";
import { ActionButton } from "@/shared/ui/ActionButton";
import { fontSize, depth, radius, spacing, usePalette } from "@/shared/ui/theme";
import { countCompanies, type Company } from "../domain/companies";
import type { OpsReport, OpsReviewStatus } from "../domain/ops";
import { OpsCard } from "./OpsCard";

function Tile({ icon: Icon, value, label, tone }: { icon: LucideIcon; value: number; label: string; tone: "info" | "success" | "warning" | "danger" }) {
  const p = usePalette();
  return (
    <View style={[styles.tile, depth, { backgroundColor: p.elevated }]} accessible accessibilityLabel={`${value} ${label}`}>
      <Icon color={p[tone]} size={22} />
      <Text style={[styles.value, { color: p.text }]}>{value}</Text>
      <Text style={[styles.label, { color: p.muted }]}>{label}</Text>
    </View>
  );
}

/** 04. Análise coletiva: totais da base e os indicadores do projeto (com exportação). */
export function BaseTab({ companies, ops }: { companies: Company[] | null; ops: { report: OpsReport | null; error: boolean; reload: () => Promise<void>; review: (eventId: string, status: Exclude<OpsReviewStatus, "open">) => Promise<void> } }) {
  const p = usePalette();
  const router = useRouter();
  const c = countCompanies(companies ?? []);
  return (
    <>
      <Text accessibilityRole="header" style={[styles.title, { color: p.text }]}>Métricas da base</Text>
      <View style={styles.grid}>
        <Tile icon={Building2} value={c.todos} label="Pontos cadastrados" tone="info" />
        <Tile icon={CircleCheck} value={c.ativos} label="Ativas (selo)" tone="success" />
        <Tile icon={Clock} value={c.pendentes} label="Pendentes" tone="warning" />
        <Tile icon={Ban} value={c.bloqueados} label="Bloqueadas" tone="danger" />
      </View>
      <OpsCard report={ops.report} error={ops.error} onReload={() => void ops.reload()} onReview={ops.review} />
      <InsightsPanel />
      <ActionButton label="Exportar base territorial" onPress={() => router.push("/exportar")} />
    </>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: fontSize.title, fontWeight: "800", letterSpacing: -0.3 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  tile: { width: "47%", flexGrow: 1, borderRadius: radius.lg, padding: spacing.md, gap: 4 },
  value: { fontSize: 28, fontWeight: "800" },
  label: { fontSize: 13, fontWeight: "600" },
});
