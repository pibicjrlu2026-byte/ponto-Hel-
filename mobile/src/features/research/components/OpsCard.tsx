import { CircleAlert, CircleCheck, TriangleAlert } from "lucide-react-native";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Body, Card, SectionTitle } from "@/shared/ui/Screen";
import { TextLink } from "@/shared/ui/TextLink";
import { radius, spacing, usePalette } from "@/shared/ui/theme";
import { filterOps, opsLabel, OPS_FILTERS, type OpsFilter, type OpsReport } from "../domain/ops";
import { Chips } from "./Chips";

const when = (iso: string) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

/** Aviso no topo do painel quando algo deu errado nas últimas 24 h. */
export function OpsAlert({ report, onOpen }: { report: OpsReport | null; onOpen: () => void }) {
  const p = usePalette();
  if (!report || report.errors24h === 0) return null;
  return (
    <View testID="ops-alerta" accessibilityRole="alert" style={[styles.alert, { backgroundColor: p.dangerSurface, borderColor: p.danger }]}>
      <TriangleAlert color={p.danger} size={22} />
      <View style={styles.grow}>
        <Text style={[styles.alertTitle, { color: p.danger }]}>
          {report.errors24h === 1 ? "1 falha" : `${report.errors24h} falhas`} no sistema nas últimas 24 h
        </Text>
        <TextLink label="Ver o registro" onPress={onOpen} />
      </View>
    </View>
  );
}

/** Saúde do sistema: falhas e ações concluídas (rastreabilidade), sem dados de quem usou. */
export function OpsCard({ report, error, onReload }: { report: OpsReport | null; error: boolean; onReload: () => void }) {
  const p = usePalette();
  const [filter, setFilter] = useState<OpsFilter>("erros");
  const events = report ? filterOps(report.events, filter).slice(0, 30) : [];
  return (
    <>
      <SectionTitle>Saúde do sistema</SectionTitle>
      <Card raised>
        {error ? <Body muted>Não foi possível carregar o registro agora.</Body> : null}
        {!report && !error ? <Body muted>Carregando…</Body> : null}
        {report ? (
          <View style={styles.stats}>
            <View style={styles.stat}>
              <Text style={[styles.value, { color: report.errors24h ? p.danger : p.text }]}>{report.errors24h}</Text>
              <Text style={[styles.statLabel, { color: p.muted }]}>falhas em 24 h</Text>
            </View>
            <View style={styles.stat}>
              <Text style={[styles.value, { color: p.text }]}>{report.completed24h}</Text>
              <Text style={[styles.statLabel, { color: p.muted }]}>ações concluídas em 24 h</Text>
            </View>
          </View>
        ) : null}
        <Chips items={OPS_FILTERS} value={filter} onChange={setFilter} />
        {report && events.length === 0 ? <Body muted>{filter === "erros" ? "Nenhuma falha registrada nos últimos 30 dias." : "Nada registrado."}</Body> : null}
        {events.map((e, i) => {
          const Icon = e.level === "error" ? CircleAlert : CircleCheck;
          const color = e.level === "error" ? p.danger : p.primary;
          return (
            <View key={`${e.requestId}-${i}`} style={[styles.row, { borderTopColor: p.border }]}>
              <Icon color={color} size={18} />
              <View style={styles.grow}>
                <Text style={[styles.what, { color: p.text }]}>
                  {opsLabel(e)}
                  {e.status ? ` · ${e.status}` : ""}
                </Text>
                <Text style={[styles.meta, { color: p.muted }]}>
                  {when(e.at)} · {e.source === "app" ? "app" : "API"} · {e.route}
                </Text>
                {e.message ? <Text style={[styles.meta, { color: p.muted }]}>{e.message}</Text> : null}
              </View>
            </View>
          );
        })}
        <TextLink label="Atualizar" onPress={onReload} />
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  alert: { flexDirection: "row", gap: spacing.sm, alignItems: "flex-start", borderWidth: 1, borderRadius: radius.lg, padding: spacing.md },
  alertTitle: { fontSize: 16, fontWeight: "800" },
  grow: { flex: 1, gap: 2 },
  stats: { flexDirection: "row" },
  stat: { flex: 1, alignItems: "center", gap: 2 },
  value: { fontSize: 26, fontWeight: "800" },
  statLabel: { fontSize: 12, textAlign: "center" },
  row: { flexDirection: "row", gap: spacing.sm, paddingTop: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth },
  what: { fontSize: 15, fontWeight: "700" },
  meta: { fontSize: 12 },
});
