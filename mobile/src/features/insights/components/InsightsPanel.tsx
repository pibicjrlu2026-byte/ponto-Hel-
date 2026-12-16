import type { ReactNode } from "react";
import { StyleSheet } from "react-native";
import { currentTerritory } from "@/shared/config/territory";
import { ChartCard } from "@/shared/ui/charts/ChartCard";
import type { ChartBlock } from "@/shared/ui/charts/chartSpec";
import { SkeletonList } from "@/shared/ui/LoadingState";
import { Enter } from "@/shared/ui/motion";
import { Body } from "@/shared/ui/Screen";
import { SelectField } from "@/shared/ui/SelectField";
import { ErrorState } from "@/shared/ui/StatePanel";
import { spacing } from "@/shared/ui/theme";
import { breakdownSlices, formatPeriodLabel, formatValue, PERIOD_OPTIONS, seriesData, UNIT_TEXT, type MetricsReport } from "../domain/insights";
import { INSIGHTS_HELP } from "../domain/chartHelp";
import { useInsights } from "../hooks/useInsights";

const ALL = "__todos__";
const OUTCOME_ORDER = ["acolhida", "policia", "saude", "familia", "sem_contato", "outro", "sem_registro", "em_aberto"];
/** Cada assunto mantém a mesma cor em todos os gráficos (posição em SERIES). */
const COLOR = { pedidos: 1, formacoes: 2, mapa: 0, rotas: 6 } as const;
const SUS_REFERENCE = 68;
/** Um gráfico vazio não diz nada: mostra a frase no lugar. */
const hasData = (data: readonly { count: number }[]) => data.some((d) => d.count > 0);

export type InsightsTopic = "alertas" | "formacao" | "uso";

/** Os gráficos de um assunto. Situação e cadastro dos pontos ficam só em Relatórios. `period` e `place` vão na imagem baixada. */
export function InsightsCharts({ topic, report, period = "", place = "" }: { topic: InsightsTopic; report: MetricsReport; period?: string; place?: string }) {
  const get = (id: string) => report.indicators.find((i) => i.id === id);
  const line = (id: string) => seriesData(report.series, id);
  const every = UNIT_TEXT[report.series.unit];
  const context = [period, place].filter(Boolean).join(" · ");
  const meter = (id: string, max: number, mark?: { value: number; label: string }): ChartBlock[] => {
    const i = get(id);
    return i ? [{ kind: "meter", testID: `medidor-${id}`, label: i.label, value: i.value, max, text: formatValue(i.value, i.unit), mark }] : [];
  };
  const numbers = (...ids: string[]): ChartBlock => ({ kind: "numbers", items: ids.flatMap((id) => (get(id) ? [{ id, label: get(id)!.label, text: formatValue(get(id)!.value, get(id)!.unit) }] : [])) });
  const trend = (id: keyof typeof COLOR, title: string, style: "linha" | "colunas", unit: readonly [string, string]) => (
    <ChartCard testID={`cartao-${id}`} title={`${title} ${every}`} context={context} help={INSIGHTS_HELP[id]} empty={!hasData(line(id))} blocks={[{ kind: "trend", testID: `grafico-${id}`, style, data: line(id), unit, color: COLOR[id] }]} />
  );
  const outcomes = breakdownSlices(get("alertas_por_desfecho"));
  const funnel = breakdownSlices(get("taxa_adesao"));
  const answers = breakdownSlices(get("respostas_usabilidade"));
  const tests = breakdownSlices(get("formacoes"));
  const reach = breakdownSlices(get("pedidos_de_ajuda"));
  const sections: Record<InsightsTopic, ReactNode> = {
    alertas: (
      <>
        {trend("pedidos", "Pedidos de ajuda", "linha", ["pedido", "pedidos"])}
        <ChartCard testID="cartao-desfechos" title="Como terminaram" context={context} help={INSIGHTS_HELP.desfechos} empty={!hasData(outcomes)} blocks={[{ kind: "donut", testID: "grafico-desfechos", data: outcomes, order: OUTCOME_ORDER, unit: "alertas" }]} />
        <ChartCard testID="cartao-avisados" title="Quem foi avisado" context={context} help={INSIGHTS_HELP.avisados} empty={!hasData(reach)} blocks={[{ kind: "bars", testID: "grafico-avisados", data: reach }]} />
        <ChartCard testID="cartao-tempos" title="Tempo de resposta" context={context} help={INSIGHTS_HELP.tempos} blocks={[numbers("tempo_ate_atendimento", "tempo_ate_encerrar")]} />
      </>
    ),
    formacao: (
      <>
        {trend("formacoes", "Formações concluídas", "colunas", ["formação", "formações"])}
        <ChartCard testID="cartao-provas" title="Resultado das provas" context={context} help={INSIGHTS_HELP.provas} empty={!hasData(tests)} blocks={[{ kind: "bars", testID: "grafico-provas", data: tests }, ...meter("taxa_aprovacao_formacao", 100)]} />
        <ChartCard testID="cartao-funil" title="Do registro ao credenciamento" context={context} help={INSIGHTS_HELP.funil} empty={!hasData(funnel)} blocks={[{ kind: "bars", testID: "grafico-funil", data: funnel, share: false }, ...meter("taxa_adesao", 100)]} />
        <ChartCard testID="cartao-aprovacoes" title="Aprovações e avaliações" context={context} help={INSIGHTS_HELP.aprovacoes} blocks={[numbers("credenciamentos_periodo"), ...meter("nota_media_pontos", 5)]} />
      </>
    ),
    uso: (
      <>
        {trend("mapa", "Aberturas do mapa", "linha", ["abertura", "aberturas"])}
        {trend("rotas", "Rotas iniciadas", "linha", ["rota", "rotas"])}
        <ChartCard
          testID="cartao-usabilidade"
          title="Questionário de usabilidade"
          context={context}
          help={INSIGHTS_HELP.usabilidade}
          empty={!hasData(answers)}
          blocks={[...meter("nota_sus", 100, { value: SUS_REFERENCE, label: `Risco: ${SUS_REFERENCE}, a referência do método SUS` }), { kind: "bars", testID: "grafico-respostas", data: answers }]}
        />
      </>
    ),
  };
  return sections[topic];
}

/** Indicadores de um assunto, por período e território. */
export function InsightsPanel({ topic }: { topic: InsightsTopic }) {
  const s = useInsights();
  const territories = s.report?.territories ?? [];
  const periodText = formatPeriodLabel(s.period);
  const territoryName = territories.find((territory) => territory.id === s.territory)?.name ?? (territories.length > 1 ? "Todos os territórios" : currentTerritory().name);
  return (
    <>
      <SelectField testID="metricas-periodo" label="Período" options={PERIOD_OPTIONS} value={s.preset} onChange={s.setPreset} />
      {territories.length > 1 ? (
        <SelectField testID="metricas-territorio" label="Território" options={[{ value: ALL, label: "Todos" }, ...territories.map((t) => ({ value: t.id, label: t.name }))]} value={s.territory ?? ALL} onChange={(v) => s.setTerritory(v === ALL ? null : v)} />
      ) : null}
      <Body muted>{s.loading && s.report ? "Atualizando…" : s.report ? `${periodText} · ${territoryName}` : periodText}</Body>
      {s.error ? <ErrorState title={s.error} onRetry={() => void s.reload()} /> : null}
      {s.report === null && !s.error ? <SkeletonList rows={3} testID="insights-skeleton" /> : null}
      {s.report ? <Enter key={`${s.report.generatedAt}`} style={[styles.sections, s.loading && styles.stale]}><InsightsCharts topic={topic} report={s.report} period={periodText} place={territoryName} /></Enter> : null}
    </>
  );
}

const styles = StyleSheet.create({
  sections: { gap: spacing.md },
  stale: { opacity: 0.5 },
});
