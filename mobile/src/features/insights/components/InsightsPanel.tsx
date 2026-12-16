import { StyleSheet, Text, View } from "react-native";
import { currentTerritory } from "@/shared/config/territory";
import { BarChart, DonutChart, Meter } from "@/shared/ui/charts/Charts";
import { TrendChart } from "@/shared/ui/charts/TrendChart";
import { SkeletonList } from "@/shared/ui/LoadingState";
import { Enter } from "@/shared/ui/motion";
import { OptionGroup } from "@/shared/ui/OptionGroup";
import { Body, Card, SectionTitle } from "@/shared/ui/Screen";
import { ErrorState } from "@/shared/ui/StatePanel";
import { spacing, usePalette } from "@/shared/ui/theme";
import { MenuDisclosure } from "@/features/account/components/MenuRow";
import { breakdownSlices, formatPeriodLabel, formatValue, PERIOD_OPTIONS, seriesData, UNIT_TEXT, type Indicator, type MetricsReport } from "../domain/insights";
import { useInsights } from "../hooks/useInsights";

const ALL = "__todos__";
const STATUS_ORDER = ["pending", "validated", "liberado", "bloqueado"];
const OUTCOME_ORDER = ["acolhida", "policia", "saude", "familia", "sem_contato", "outro", "sem_registro", "em_aberto"];
/** Cada assunto mantém a mesma cor em todos os gráficos (posição em SERIES). */
const COLOR = { pedidos: 1, cadastros: 0, formacoes: 2, mapa: 0, rotas: 6 } as const;
const SUS_REFERENCE = 68;
/** Um gráfico vazio não diz nada: mostra a frase no lugar. */
const hasData = (data: readonly { count: number }[]) => data.some((d) => d.count > 0);

function Numbers({ items }: { items: readonly (Indicator | undefined)[] }) {
  const p = usePalette();
  return (
    <View style={styles.numbers}>
      {items.map((i) =>
        i ? (
          <View key={i.id} style={styles.number} accessible accessibilityLabel={`${i.label}: ${formatValue(i.value, i.unit)}`}>
            <Text style={[styles.value, { color: p.text }]}>{formatValue(i.value, i.unit)}</Text>
            <Text style={[styles.label, { color: p.muted }]}>{i.label}</Text>
          </View>
        ) : null,
      )}
    </View>
  );
}

function ChartCard({ title, empty, children }: { title: string; empty?: boolean; children: React.ReactNode }) {
  const p = usePalette();
  return (
    <Card raised>
      <Text accessibilityRole="header" style={[styles.cardTitle, { color: p.text }]}>{title}</Text>
      {empty ? <Body muted>Nada registrado neste período.</Body> : children}
    </Card>
  );
}

/** As seções do painel, cada uma com o gráfico que responde à pergunta dela. */
export function InsightsCharts({ report }: { report: MetricsReport }) {
  const get = (id: string) => report.indicators.find((i) => i.id === id);
  const line = (id: string) => seriesData(report.series, id);
  const every = UNIT_TEXT[report.series.unit];
  const meter = (id: string, max: number, mark?: { value: number; label: string }) => {
    const i = get(id);
    return i ? <Meter testID={`medidor-${id}`} label={i.label} value={i.value} max={max} text={formatValue(i.value, i.unit)} mark={mark} /> : null;
  };
  const outcomes = breakdownSlices(get("alertas_por_desfecho"));
  const situation = breakdownSlices(get("pontos_por_situacao"));
  const funnel = breakdownSlices(get("taxa_adesao"));
  const answers = breakdownSlices(get("respostas_usabilidade"));
  const tests = breakdownSlices(get("formacoes"));
  const reach = breakdownSlices(get("pedidos_de_ajuda"));
  const p = usePalette();
  return (
    <>
      <SectionTitle>Pedidos de ajuda</SectionTitle>
      <ChartCard title={`Pedidos ${every}`} empty={!hasData(line("pedidos"))}>
        <TrendChart testID="grafico-pedidos" kind="linha" data={line("pedidos")} unit={["pedido", "pedidos"]} color={COLOR.pedidos} />
      </ChartCard>
      <ChartCard title="Como terminaram" empty={!hasData(outcomes)}>
        <DonutChart testID="grafico-desfechos" data={outcomes} order={OUTCOME_ORDER} unit="alertas" />
      </ChartCard>
      <ChartCard title="Quem foi avisado" empty={!hasData(reach)}>
        <BarChart testID="grafico-avisados" data={reach} />
      </ChartCard>
      <Card raised><Numbers items={[get("tempo_ate_atendimento"), get("tempo_ate_encerrar")]} /></Card>

      <SectionTitle>Pontos de acolhimento</SectionTitle>
      <ChartCard title="Situação hoje" empty={!hasData(situation)}>
        <DonutChart testID="grafico-pontos" data={situation} order={STATUS_ORDER} />
      </ChartCard>
      <ChartCard title={`Novos cadastros ${every}`} empty={!hasData(line("cadastros"))}>
        <TrendChart testID="grafico-cadastros" kind="colunas" data={line("cadastros")} unit={["ponto", "pontos"]} color={COLOR.cadastros} />
      </ChartCard>
      <ChartCard title="Do registro ao credenciamento" empty={!hasData(funnel)}>
        <BarChart testID="grafico-funil" data={funnel} share={false} />
        {meter("taxa_adesao", 100)}
      </ChartCard>
      <Card raised>
        <Numbers items={[get("pontos_no_mapa"), get("credenciamentos_periodo")]} />
        {meter("nota_media_pontos", 5)}
      </Card>

      <SectionTitle>Formação</SectionTitle>
      <ChartCard title={`Formações concluídas ${every}`} empty={!hasData(line("formacoes"))}>
        <TrendChart testID="grafico-formacoes" kind="colunas" data={line("formacoes")} unit={["formação", "formações"]} color={COLOR.formacoes} />
      </ChartCard>
      <ChartCard title="Resultado das provas" empty={!hasData(tests)}>
        <BarChart testID="grafico-provas" data={tests} />
        {meter("taxa_aprovacao_formacao", 100)}
      </ChartCard>

      <SectionTitle>Uso do app</SectionTitle>
      <ChartCard title={`Aberturas do mapa ${every}`} empty={!hasData(line("mapa"))}>
        <TrendChart testID="grafico-mapa" kind="linha" data={line("mapa")} unit={["abertura", "aberturas"]} color={COLOR.mapa} />
      </ChartCard>
      <ChartCard title={`Rotas iniciadas ${every}`} empty={!hasData(line("rotas"))}>
        <TrendChart testID="grafico-rotas" kind="linha" data={line("rotas")} unit={["rota", "rotas"]} color={COLOR.rotas} />
      </ChartCard>

      <SectionTitle>Facilidade de uso</SectionTitle>
      <ChartCard title="Questionário de usabilidade" empty={!hasData(answers)}>
        {meter("nota_sus", 100, { value: SUS_REFERENCE, label: `Risco: ${SUS_REFERENCE}, a referência do método SUS` })}
        <BarChart testID="grafico-respostas" data={answers} />
      </ChartCard>

      <Card raised>
        <MenuDisclosure icon="about" label="Como cada número é calculado" testID="como-calcula">
          {report.indicators.map((i) => (
            <View key={i.id} style={styles.method}>
              <Text style={[styles.cardTitle, styles.methodTitle, { color: p.text }]}>{i.label}</Text>
              <Body muted>{i.formula}</Body>
              <Body muted>{`Fonte: ${i.source}`}</Body>
            </View>
          ))}
        </MenuDisclosure>
      </Card>
    </>
  );
}

/** Indicadores por período e território. */
export function InsightsPanel() {
  const s = useInsights();
  const territories = s.report?.territories ?? [];
  const periodText = formatPeriodLabel(s.period);
  const territoryName = territories.find((territory) => territory.id === s.territory)?.name ?? (territories.length > 1 ? "Todos os territórios" : currentTerritory().name);
  return (
    <>
      <SectionTitle>Período</SectionTitle>
      <OptionGroup options={PERIOD_OPTIONS} value={s.preset} onChange={s.setPreset} />
      {territories.length > 1 ? (
        <>
          <SectionTitle>Território</SectionTitle>
          <OptionGroup
            direction="column"
            options={[{ value: ALL, label: "Todos" }, ...territories.map((t) => ({ value: t.id, label: t.name }))]}
            value={s.territory ?? ALL}
            onChange={(v) => s.setTerritory(v === ALL ? null : v)}
          />
        </>
      ) : null}
      <Body muted>{s.loading && s.report ? "Atualizando…" : s.report ? `${periodText} · ${territoryName}` : periodText}</Body>
      {s.error ? <ErrorState title={s.error} onRetry={() => void s.reload()} /> : null}
      {s.report === null && !s.error ? <SkeletonList rows={3} testID="insights-skeleton" /> : null}
      {s.report ? <Enter key={`${s.report.generatedAt}`} style={[styles.sections, s.loading && styles.stale]}><InsightsCharts report={s.report} /></Enter> : null}
    </>
  );
}

const styles = StyleSheet.create({
  sections: { gap: spacing.md },
  stale: { opacity: 0.5 },
  numbers: { flexDirection: "row", gap: spacing.md },
  number: { flex: 1, gap: 2 },
  value: { fontSize: 22, fontWeight: "800" },
  label: { fontSize: 13, lineHeight: 18 },
  cardTitle: { fontSize: 16, fontWeight: "700" },
  methodTitle: { fontSize: 14 },
  method: { gap: 2, paddingBottom: spacing.sm },
});
