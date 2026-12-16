import { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { InsightsPanel, type InsightsTopic } from "@/features/insights/components/InsightsPanel";
import { userAdminRepository } from "@/features/userAdmin/data/userAdminRepository";
import { SkeletonList } from "@/shared/ui/LoadingState";
import { Card } from "@/shared/ui/Screen";
import { ErrorState } from "@/shared/ui/StatePanel";
import { fontSize, spacing, usePalette } from "@/shared/ui/theme";
import type { useCancellations } from "../hooks/useCancellations";
import type { useOps } from "../hooks/useOps";
import { Chips } from "./Chips";
import { OpsCard } from "./OpsCard";
import { SuspiciousCard } from "./SuspiciousCard";

export type MetricsTopic = InsightsTopic | "sistema";

const TOPICS: readonly { id: MetricsTopic; label: string }[] = [
  { id: "alertas", label: "Alertas" },
  { id: "formacao", label: "Formação" },
  { id: "uso", label: "Uso do app" },
  { id: "sistema", label: "Sistema" },
];

function AccountTotals() {
  const p = usePalette();
  const [totals, setTotals] = useState<{ todas: number; equipe: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(async () => {
    try {
      setTotals((await userAdminRepository.list({ page: 1, role: "user" })).counts);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => void load(), [load]);
  if (failed) return <ErrorState title="Não foi possível carregar os totais." onRetry={() => void load()} />;
  if (!totals) return <SkeletonList rows={1} testID="metrics-skeleton" />;
  return (
    <Card raised>
      <View style={styles.totals}>
        {([[totals.todas, "contas pessoais"], [totals.equipe, "pessoas na equipe"]] as const).map(([value, label]) => (
          <View key={label} style={styles.total} accessible accessibilityLabel={`${value} ${label}`}>
            <Text style={[styles.value, { color: p.text }]}>{value}</Text>
            <Text style={[styles.label, { color: p.muted }]}>{label}</Text>
          </View>
        ))}
      </View>
    </Card>
  );
}

type Props = { topic: MetricsTopic; onTopic: (topic: MetricsTopic) => void; ops: ReturnType<typeof useOps>; suspicious: ReturnType<typeof useCancellations> };

/** Métricas, um assunto por vez. Números do cadastro dos pontos ficam em Relatórios. */
export function BaseTab({ topic, onTopic, ops, suspicious }: Props) {
  const p = usePalette();
  return (
    <>
      <Text accessibilityRole="header" style={[styles.title, { color: p.text }]}>Métricas</Text>
      <Chips items={TOPICS} value={topic} onChange={onTopic} />
      {topic === "alertas" ? <SuspiciousCard items={suspicious.items} error={suspicious.error} onReview={suspicious.review} /> : null}
      {topic === "uso" ? <AccountTotals /> : null}
      {topic === "sistema" ? <OpsCard report={ops.report} error={ops.error} onReload={() => void ops.reload()} onReview={ops.review} /> : <InsightsPanel topic={topic} />}
    </>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: fontSize.title, fontWeight: "800", letterSpacing: -0.3 },
  totals: { flexDirection: "row" },
  total: { flex: 1, alignItems: "center", gap: 2 },
  value: { fontSize: 26, fontWeight: "800" },
  label: { fontSize: 13, textAlign: "center" },
});
