import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { SHOP_TYPES, WOMEN_ON_STAFF } from "@/features/fieldwork/domain/visit";
import { RegistryFacts } from "@/features/registry/components/PointSheet";
import { registryApi } from "@/features/registry/data/registryApi";
import { onRegistryChanged } from "@/features/registry/data/registryEvents";
import { REGISTRY_FILTERS, type RegistryItem, type RegistryReport } from "@/features/registry/domain/registry";
import { criterionLabel } from "@/features/admin/domain/criteria";
import { usePaged } from "@/shared/hooks/usePaged";
import { ChartCard } from "@/shared/ui/charts/ChartCard";
import type { ChartBlock } from "@/shared/ui/charts/chartSpec";
import { ActionButton } from "@/shared/ui/ActionButton";
import { SkeletonList } from "@/shared/ui/LoadingState";
import { PaginationControl } from "@/shared/ui/PaginationControl";
import { Body, Card, SectionTitle } from "@/shared/ui/Screen";
import { SelectField } from "@/shared/ui/SelectField";
import { EmptyState, ErrorState } from "@/shared/ui/StatePanel";
import { TextLink } from "@/shared/ui/TextLink";
import { fontSize, spacing, usePalette } from "@/shared/ui/theme";
import { REPORT_HELP } from "../domain/reportHelp";
import { researchRepository, type CompanyReport } from "../data/researchRepository";

const TYPE_ORDER = SHOP_TYPES.map((t) => t.value);
const ANY = { value: "", label: "Todos" };
const WOMEN_ORDER = WOMEN_ON_STAFF.map((w) => w.value);
const STATUS_ORDER = ["pendentes", "aguardando", "ativos", "desativados"];
const POINTS = ["ponto", "pontos"] as const;
/** Média das notas de adesão: "4,2", ou "sem dados". */
export function average(adhesion: RegistryReport["adhesion"]): string {
  const total = adhesion.reduce((n, a) => n + a.count, 0);
  return total ? (adhesion.reduce((n, a) => n + Number(a.id) * a.count, 0) / total).toFixed(1).replace(".", ",") : "sem dados";
}
const NO_DECISIONS: CompanyReport["decisions"] = [];

/** Gráficos da base. Trocar um filtro busca de novo e mantém o gráfico anterior até chegar o novo. */
function Dashboard() {
  const p = usePalette();
  const router = useRouter();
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
  const chosen = [
    ["Situação", REGISTRY_FILTERS.find((f) => f.id === filter && filter !== "todos")?.label],
    ["Tipo", SHOP_TYPES.find((t) => t.value === shopType)?.label],
    ["Mulheres na equipe", WOMEN_ON_STAFF.find((w) => w.value === women)?.label],
  ].flatMap(([name, value]) => (value ? [`${name}: ${value}`] : []));
  const context = chosen.length ? chosen.join(" · ") : "Todos os pontos de acolhimento";
  const chart = (id: keyof typeof REPORT_HELP, title: string, block: ChartBlock) => <ChartCard testID={`cartao-${id}`} title={title} context={context} help={REPORT_HELP[id]} blocks={[{ ...block, testID: `grafico-${id}` } as ChartBlock]} />;
  const known = report ? report.total - report.withoutProfile : 0;
  return (
    <>
      <Text accessibilityRole="header" style={[styles.title, { color: p.text }]}>Relatórios</Text>
      <SelectField testID="relatorio-situacao" label="Situação" options={REGISTRY_FILTERS.map((f) => ({ value: f.id as string, label: f.label }))} value={filter} onChange={setFilter} />
      <SelectField testID="relatorio-tipo" label="Tipo de comércio" options={[ANY, ...SHOP_TYPES.map((t) => ({ value: t.value as string, label: t.label }))]} value={shopType} onChange={setShopType} />
      <SelectField testID="relatorio-mulheres" label="Mulheres na equipe" options={[ANY, ...WOMEN_ON_STAFF.map((w) => ({ value: w.value as string, label: w.label }))]} value={women} onChange={setWomen} />
      {failed ? (
        <ErrorState title="Não foi possível carregar o relatório." onRetry={() => setAttempt((n) => n + 1)} />
      ) : null}
      {!report && !failed ? (
        <SkeletonList rows={3} testID="report-skeleton" />
      ) : null}
      {report && !failed && report.total === 0 ? <EmptyState title="Nenhum ponto com esses filtros" message="Mude a situação, o tipo ou a equipe." /> : null}
      {report && !failed && report.total > 0 ? (
        <>
          {chart("meses", "Cadastros por mês", { kind: "trend", style: "colunas", data: report.timeline, unit: POINTS, summary: `Últimos 12 meses: ${report.timeline.reduce((n, m) => n + m.count, 0)}` })}
          {chart("situacao", "Situação dos pontos", { kind: "donut", data: report.status, order: STATUS_ORDER })}
          {known > 0 ? (
            <>
              {chart("tipos", "Tipos de comércio", { kind: "donut", data: report.types, order: TYPE_ORDER })}
              {chart("mulheres", "Mulheres na equipe", { kind: "donut", data: report.women, order: WOMEN_ORDER })}
              {chart("adesao", "Adesão ao projeto, de 1 a 5", { kind: "trend", style: "colunas", data: report.adhesion.map((a) => ({ ...a, label: `Nota ${a.label}` })), unit: POINTS, summary: `Média: ${average(report.adhesion)}` })}
            </>
          ) : null}
          {report.hours.length > 0 ? chart("horarios", "Horário de funcionamento", { kind: "bars", data: report.hours }) : null}
          {report.staff.length > 0 ? chart("equipe", "Tamanho da equipe", { kind: "bars", data: report.staff }) : null}
          {report.neighborhoods.length > 0 ? chart("bairros", "Pontos por bairro", { kind: "bars", data: report.neighborhoods }) : null}
          {chart("origem", "Quem cadastrou", { kind: "bars", data: report.origin })}
          {report.withoutProfile > 0 ? <Body muted>{report.withoutProfile === 1 ? "1 ponto se cadastrou sozinho: tipo, mulheres na equipe e adesão só vêm da visita da equipe, e ele não entra nesses gráficos." : `${report.withoutProfile} pontos se cadastraram sozinhos: tipo, mulheres na equipe e adesão só vêm da visita da equipe, e eles não entram nesses gráficos.`}</Body> : null}
        </>
      ) : null}
      <ActionButton testID="exportar-base" label="Exportar base territorial" onPress={() => router.push("/exportar")} />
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
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    setReport(null);
    void researchRepository.report(item.id).then((r) => alive && setReport(r));
    return () => {
      alive = false;
    };
  }, [item.id, attempt]);
  const decisions = usePaged(report?.decisions ?? NO_DECISIONS, item.id);
  const trained = report?.trainees ?? [];
  const score = trained.length ? `${Math.round(trained.reduce((s, t) => s + t.score, 0) / trained.length)}%` : "—";
  return (
    <>
      <TextLink testID="relatorio-voltar" label="‹ Pontos de acolhimento" onPress={onBack} />
      <Text accessibilityRole="header" style={[styles.title, { color: p.text }]}>{item.name}</Text>
      {report?.failed ? <ErrorState title="Parte deste relatório não carregou." onRetry={() => setAttempt((n) => n + 1)} /> : null}
      {report ? (
        <Card raised>
          <View style={styles.stats}>
            <Stat value={report.trainees ? String(trained.length) : "—"} label="pessoas formadas" />
            <Stat value={score} label="nota média" />
            <Stat value={report.reviews?.average != null ? report.reviews.average.toFixed(1).replace(".", ",") : "—"} label={`avaliação (${report.reviews?.count ?? 0})`} />
          </View>
        </Card>
      ) : (
        <SkeletonList rows={2} />
      )}
      <SectionTitle>Histórico de credenciamento</SectionTitle>
      {report && !report.failed && decisions.items.length === 0 ? <Body muted>Nenhuma decisão registrada.</Body> : null}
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
