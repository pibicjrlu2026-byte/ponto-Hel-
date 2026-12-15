import { ChevronRight } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { PointReview } from "@/features/admin/components/PointReviewCard";
import { noSelect } from "@/shared/ui/noSelect";
import { SkeletonList } from "@/shared/ui/LoadingState";
import { Body, Card, SectionTitle } from "@/shared/ui/Screen";
import { TextLink } from "@/shared/ui/TextLink";
import { depth, fontSize, radius, spacing, usePalette } from "@/shared/ui/theme";
import { researchRepository, type CompanyReport } from "../data/researchRepository";
import { formatCnpj, type Company } from "../domain/companies";
import { StatusBadge } from "./StatusBadge";

function Stat({ value, label }: { value: string; label: string }) {
  const p = usePalette();
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${value} ${label}`}>
      <Text style={[styles.statValue, { color: p.text }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: p.muted }]}>{label}</Text>
    </View>
  );
}

function Audit({ company, onDecided, onBack }: { company: Company; onDecided: () => void; onBack: () => void }) {
  const p = usePalette();
  const [report, setReport] = useState<CompanyReport | null>(null);
  const [changing, setChanging] = useState(false);
  useEffect(() => {
    setReport(null);
    void researchRepository.report(company.id).then(setReport);
  }, [company.id]);
  const trained = report?.trainees ?? [];
  const avgScore = trained.length ? Math.round(trained.reduce((s, t) => s + t.score, 0) / trained.length) : null;
  const rating = report?.reviews?.average != null ? report.reviews.average.toFixed(1).replace(".", ",") : "—";
  return (
    <>
      <TextLink label="‹ Todos os pontos de acolhimento" onPress={onBack} />
      <Text accessibilityRole="header" style={[styles.title, { color: p.text }]}>{company.name}</Text>
      {company.cnpj ? <Body muted>CNPJ {formatCnpj(company.cnpj)}</Body> : null}
      <Card raised>
        <View style={styles.row}>
          <Text style={[styles.label, { color: p.text }]}>Status da conta</Text>
          <StatusBadge status={company.status} />
        </View>
        {changing ? (
          <PointReview point={company} onDecided={() => { setChanging(false); onDecided(); }} />
        ) : (
          <TextLink label={company.status === "liberado" ? "Desativar ou rever a aprovação" : company.status === "pending" ? "Validar cadastro" : "Rever o bloqueio"} onPress={() => setChanging(true)} />
        )}
      </Card>
      <Card raised>
        {report === null ? (
          <Body muted>Carregando…</Body>
        ) : (
          <View style={styles.stats}>
            <Stat value={String(trained.length)} label="pessoas formadas" />
            <Stat value={avgScore === null ? "—" : `${avgScore}%`} label="nota média" />
            <Stat value={rating} label={`avaliação (${report.reviews?.count ?? 0})`} />
          </View>
        )}
      </Card>
      <SectionTitle>Histórico de credenciamento</SectionTitle>
      {report && report.decisions.length === 0 ? <Body muted>Nenhuma decisão registrada.</Body> : null}
      {report?.decisions.map((d, i) => (
        <Card key={i} raised>
          <Text style={[styles.label, { color: p.text }]}>{d.status === "liberado" ? "Aprovado" : "Bloqueado"}{d.at ? ` · ${d.at.toLocaleDateString("pt-BR")}` : ""}</Text>
          {d.adminName ? <Body muted>Por {d.adminName}</Body> : null}
          {d.reason ? <Body muted>{d.reason}</Body> : null}
        </Card>
      ))}
      <Body muted>Os atendimentos são anônimos: o painel mostra números, nunca quem pediu ajuda.</Body>
    </>
  );
}

/** 03. Auditoria individual: escolher o ponto e ver status, formação, avaliação e histórico. */
export function ReportTab({ companies, selected, onSelect, onDecided }: { companies: Company[] | null; selected: string | null; onSelect: (id: string | null) => void; onDecided: () => void }) {
  const p = usePalette();
  const company = companies?.find((c) => c.id === selected);
  if (company) return <Audit company={company} onDecided={onDecided} onBack={() => onSelect(null)} />;
  return (
    <>
      <Text accessibilityRole="header" style={[styles.title, { color: p.text }]}>Auditoria individual</Text>
      <Body muted>Escolha um ponto de acolhimento.</Body>
      {companies === null ? <SkeletonList rows={3} testID="reports-skeleton" /> : null}
      {companies?.map((c) => (
        <Pressable key={c.id} onPress={() => onSelect(c.id)} accessibilityRole="button" style={[styles.item, depth, noSelect, { backgroundColor: p.elevated }]}>
          <View style={styles.grow}>
            <Text selectable={false} style={[styles.label, { color: p.text }]}>{c.name}</Text>
            <StatusBadge status={c.status} />
          </View>
          <ChevronRight color={p.muted} size={20} />
        </Pressable>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: fontSize.title, fontWeight: "800", letterSpacing: -0.3 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm },
  label: { fontSize: 16, fontWeight: "700" },
  stats: { flexDirection: "row" },
  stat: { flex: 1, alignItems: "center", gap: 2 },
  statValue: { fontSize: 24, fontWeight: "800" },
  statLabel: { fontSize: 12, textAlign: "center" },
  item: { flexDirection: "row", alignItems: "center", gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg },
  grow: { flex: 1, gap: 4 },
});
