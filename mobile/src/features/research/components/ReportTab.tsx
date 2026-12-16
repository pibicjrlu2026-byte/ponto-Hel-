import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { SHOP_TYPES, WOMEN_ON_STAFF } from "@/features/fieldwork/domain/visit";
import { RegistryFacts } from "@/features/registry/components/PointSheet";
import { registryApi } from "@/features/registry/data/registryApi";
import { onRegistryChanged } from "@/features/registry/data/registryEvents";
import { REGISTRY_FILTERS, type RegistryItem, type RegistryReport } from "@/features/registry/domain/registry";
import { criterionLabel } from "@/features/admin/domain/criteria";
import { usePaged } from "@/shared/hooks/usePaged";
import { ActionButton } from "@/shared/ui/ActionButton";
import { BarChart, DonutChart } from "@/shared/ui/charts/Charts";
import { SkeletonList } from "@/shared/ui/LoadingState";
import { PaginationControl } from "@/shared/ui/PaginationControl";
import { Body, Card, ErrorText, SectionTitle } from "@/shared/ui/Screen";
import { SelectField } from "@/shared/ui/SelectField";
import { TextLink } from "@/shared/ui/TextLink";
import { fontSize, spacing, usePalette } from "@/shared/ui/theme";
import { researchRepository, type CompanyReport } from "../data/researchRepository";

const TYPE_ORDER = SHOP_TYPES.map((t) => t.value);
const ANY = { value: "", label: "Todos" };
const NO_DECISIONS: CompanyReport["decisions"] = [];

/** Gráficos da base. Trocar um filtro busca de novo e mantém o gráfico anterior até chegar o novo. */
function Dashboard() {
  const p = usePalette();
  const [filter, setFilter] = useState("todos");
  const [shopType, setShopType] = useState("");
  const [women, setWomen] = useState("");
  const [report, setReport] = useState<RegistryReport | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => onRegistryChanged(() => setAttempt((n) => n + 1)), []);
  useEffect(() => {
    let current = true;
    registryApi.report({ filter, shopType, women }).then(
      (r) => {
        if (!current) return;
        setReport(r);
        setFailed(false);
      },
      () => current && setFailed(true),
    );
    return () => {
      current = false;
    };
  }, [filter, shopType, women, attempt]);
  const known = report ? report.total - report.withoutProfile : 0;
  return (
    <>
      <Text accessibilityRole="header" style={[styles.title, { color: p.text }]}>Relatórios</Text>
      <SelectField testID="relatorio-situacao" label="Situação" options={REGISTRY_FILTERS.map((f) => ({ value: f.id as string, label: f.label }))} value={filter} onChange={setFilter} />
      <SelectField testID="relatorio-tipo" label="Tipo de comércio" options={[ANY, ...SHOP_TYPES.map((t) => ({ value: t.value as string, label: t.label }))]} value={shopType} onChange={setShopType} />
      <SelectField testID="relatorio-mulheres" label="Mulheres na equipe" options={[ANY, ...WOMEN_ON_STAFF.map((w) => ({ value: w.value as string, label: w.label }))]} value={women} onChange={setWomen} />
      {failed ? (
        <>
          <ErrorText>Não foi possível carregar o relatório.</ErrorText>
          <ActionButton label="Tentar de novo" onPress={() => setAttempt((n) => n + 1)} />
        </>
      ) : null}
      {!report && !failed ? (
        <SkeletonList rows={3} testID="report-skeleton" />
      ) : null}
      {report && !failed && report.total === 0 ? <Body muted>Nenhum ponto com esses filtros.</Body> : null}
      {report && !failed && report.total > 0 ? (
        <>
          {known > 0 ? (
            <>
              <Card raised>
                <SectionTitle>Tipos de comércio</SectionTitle>
                <DonutChart testID="grafico-tipos" data={report.types} order={TYPE_ORDER} />
              </Card>
              <Card raised>
                <SectionTitle>Horário de funcionamento</SectionTitle>
                <BarChart testID="grafico-horarios" data={report.hours} />
              </Card>
              <Card raised>
                <SectionTitle>Mulheres na equipe</SectionTitle>
                <BarChart testID="grafico-mulheres" data={report.women} />
              </Card>
            </>
          ) : null}
          <Card raised>
            <SectionTitle>Situação dos pontos</SectionTitle>
            <BarChart testID="grafico-situacao" data={report.status} />
          </Card>
          {report.withoutProfile > 0 ? <Body muted>{report.withoutProfile === 1 ? "1 ponto se cadastrou sozinho e não informou tipo, horário nem equipe. Ele só entra na situação." : `${report.withoutProfile} pontos se cadastraram sozinhos e não informaram tipo, horário nem equipe. Eles só entram na situação.`}</Body> : null}
        </>
      ) : null}
    </>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  const p = usePalette();
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${value} ${label}`}>
      <Text style={[styles.statValue, { color: p.text }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: p.muted }]}>{label}</Text>
    </View>
  );
}

/** Um ponto por inteiro: cadastro (quem e o quê), formação, avaliações e decisões. */
function PointReport({ item, onBack }: { item: RegistryItem; onBack: () => void }) {
  const p = usePalette();
  const [report, setReport] = useState<CompanyReport | null>(null);
  useEffect(() => {
    let alive = true;
    setReport(null);
    void researchRepository.report(item.id).then((r) => alive && setReport(r));
    return () => {
      alive = false;
    };
  }, [item.id]);
  const decisions = usePaged(report?.decisions ?? NO_DECISIONS, item.id);
  const trained = report?.trainees ?? [];
  const score = trained.length ? `${Math.round(trained.reduce((s, t) => s + t.score, 0) / trained.length)}%` : "—";
  return (
    <>
      <TextLink testID="relatorio-voltar" label="‹ Pontos de acolhimento" onPress={onBack} />
      <Text accessibilityRole="header" style={[styles.title, { color: p.text }]}>{item.name}</Text>
      {report ? (
        <Card raised>
          <View style={styles.stats}>
            <Stat value={String(trained.length)} label="pessoas formadas" />
            <Stat value={score} label="nota média" />
            <Stat value={report.reviews?.average != null ? report.reviews.average.toFixed(1).replace(".", ",") : "—"} label={`avaliação (${report.reviews?.count ?? 0})`} />
          </View>
        </Card>
      ) : (
        <SkeletonList rows={2} />
      )}
      <SectionTitle>Histórico de credenciamento</SectionTitle>
      {decisions.items.map((d, i) => (
        <Card key={`${decisions.page}-${i}`} raised>
          <Text style={[styles.label, { color: p.text }]}>{d.status === "liberado" ? "Aprovado" : "Desativado"}{d.at ? ` em ${d.at.toLocaleDateString("pt-BR")}` : ""}</Text>
          {d.adminName ? <Body muted>Por {d.adminName}</Body> : null}
          {d.reason ? <Body muted>{d.reason}</Body> : null}
          {d.criteria.length ? <Body muted>{d.criteria.map(criterionLabel).join("; ")}</Body> : null}
        </Card>
      ))}
      <PaginationControl page={decisions.page} pages={decisions.pages} onChange={decisions.setPage} />
      <Card raised>
        <Text style={[styles.label, { color: p.text }]}>Cadastro</Text>
        <RegistryFacts item={item} />
      </Card>
    </>
  );
}

/** Relatórios da administração: os gráficos da base ou, vindo da lista, um ponto só. */
export function ReportTab({ selected, onBack }: { selected: RegistryItem | null; onBack: () => void }) {
  return selected ? <PointReport item={selected} onBack={onBack} /> : <Dashboard />;
}

const styles = StyleSheet.create({
  title: { fontSize: fontSize.title, fontWeight: "800", letterSpacing: -0.3 },
  label: { fontSize: 16, fontWeight: "700" },
  stats: { flexDirection: "row" },
  stat: { flex: 1, alignItems: "center", gap: 2 },
  statValue: { fontSize: 24, fontWeight: "800" },
  statLabel: { fontSize: 12, textAlign: "center" },
});
