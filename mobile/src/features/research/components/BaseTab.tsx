import { Ban, CircleCheck, Clock, MailCheck, Store, UserCheck, UsersRound, type LucideIcon } from "lucide-react-native";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { InsightsPanel } from "@/features/insights/components/InsightsPanel";
import { registryApi } from "@/features/registry/data/registryApi";
import { userAdminRepository } from "@/features/userAdmin/data/userAdminRepository";
import { ActionButton } from "@/shared/ui/ActionButton";
import { SkeletonList } from "@/shared/ui/LoadingState";
import { ErrorState } from "@/shared/ui/StatePanel";
import { fontSize, radius, spacing, useDepth, usePalette } from "@/shared/ui/theme";
import type { useOps } from "../hooks/useOps";
import type { useCancellations } from "../hooks/useCancellations";
import { OpsCard } from "./OpsCard";
import { SuspiciousCard } from "./SuspiciousCard";

type Totals = { points: number; active: number; pending: number; waiting: number; off: number; users: number; team: number };

function Tile({ icon: Icon, value, label, tone }: { icon: LucideIcon; value: number; label: string; tone: "info" | "success" | "warning" | "danger" }) {
  const p = usePalette();
  const depth = useDepth();
  return (
    <View style={[styles.tile, depth, { backgroundColor: p.elevated }]} accessible accessibilityLabel={`${value} ${label}`}>
      <Icon color={p[tone]} size={22} />
      <Text style={[styles.value, { color: p.text }]}>{value}</Text>
      <Text style={[styles.label, { color: p.muted }]}>{label}</Text>
    </View>
  );
}

/** Métricas da plataforma: totais de toda a base (não só da página aberta), saúde do sistema e indicadores. */
export function BaseTab({ ops, suspicious }: { ops: ReturnType<typeof useOps>; suspicious: ReturnType<typeof useCancellations> }) {
  const p = usePalette();
  const router = useRouter();
  const [totals, setTotals] = useState<Totals | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(async () => {
    try {
      const [points, users] = await Promise.all([registryApi.list({ page: 1, scope: "all", filter: "todos", search: "" }), userAdminRepository.list({ page: 1, role: "user" })]);
      setTotals({ points: points.counts.todos, active: points.counts.ativos, pending: points.counts.pendentes, waiting: points.counts.aguardando, off: points.counts.desativados, users: users.counts.todas, team: users.counts.equipe });
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  return (
    <>
      <SuspiciousCard items={suspicious.items} error={suspicious.error} onReview={suspicious.review} />
      <Text accessibilityRole="header" style={[styles.title, { color: p.text }]}>Métricas da plataforma</Text>
      {failed ? (
        <ErrorState title="Não foi possível carregar os totais." onRetry={() => void load()} />
      ) : null}
      {!totals && !failed ? <SkeletonList rows={2} testID="metrics-skeleton" /> : null}
      {totals && !failed ? (
        <View style={styles.grid}>
          <Tile icon={Store} value={totals.points} label="Pontos cadastrados" tone="info" />
          <Tile icon={CircleCheck} value={totals.active} label="Pontos aprovados" tone="success" />
          <Tile icon={Clock} value={totals.pending} label="Pontos pendentes" tone="warning" />
          <Tile icon={MailCheck} value={totals.waiting} label="Aguardando conta" tone="info" />
          <Tile icon={Ban} value={totals.off} label="Pontos desativados" tone="danger" />
          <Tile icon={UsersRound} value={totals.users} label="Contas pessoais" tone="info" />
          <Tile icon={UserCheck} value={totals.team} label="Pessoas na equipe" tone="success" />
        </View>
      ) : null}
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
