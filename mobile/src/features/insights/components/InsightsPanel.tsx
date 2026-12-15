import { StyleSheet, Text, View } from "react-native";
import { ActionButton } from "@/shared/ui/ActionButton";
import { OptionGroup } from "@/shared/ui/OptionGroup";
import { Body, Card, ErrorText, SectionTitle } from "@/shared/ui/Screen";
import { SkeletonList } from "@/shared/ui/LoadingState";
import { fontSize, spacing, usePalette } from "@/shared/ui/theme";
import { formatBreakdown, formatPeriodLabel, formatValue, PERIOD_OPTIONS, type Indicator } from "../domain/insights";
import { currentTerritory } from "@/shared/config/territory";
import { useInsights } from "../hooks/useInsights";

const ALL = "__todos__";

function IndicatorCard({ indicator }: { indicator: Indicator }) {
  const palette = usePalette();
  const breakdown = formatBreakdown(indicator.breakdown);
  return (
    <Card>
      <Text style={[styles.label, { color: palette.muted }]}>{indicator.label}</Text>
      <Text style={[styles.value, { color: palette.text }]}>{formatValue(indicator.value, indicator.unit)}</Text>
      {breakdown ? <Body>{breakdown}</Body> : null}
      <Body muted>{`Fórmula: ${indicator.formula}`}</Body>
      <Body muted>{`Fonte: ${indicator.source}`}</Body>
    </Card>
  );
}

/** Indicadores do MVP por período e território, e exportação da base sem dados pessoais. */
export function InsightsPanel() {
  const s = useInsights();
  const territories = s.report?.territories ?? [];
  const periodText = formatPeriodLabel(s.period);
  const territoryName = territories.find((territory) => territory.id === s.territory)?.name ?? currentTerritory().name;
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
      <Body muted>{s.report ? `${periodText} · ${territoryName}` : periodText}</Body>
      <ErrorText>{s.error}</ErrorText>
      {s.error ? <ActionButton label="Tentar de novo" onPress={() => void s.reload()} /> : null}

      <SectionTitle>Indicadores</SectionTitle>
      {s.report === null && !s.error ? <SkeletonList rows={2} testID="insights-skeleton" /> : null}
      {s.report?.indicators.map((i) => <IndicatorCard key={i.id} indicator={i} />)}
    </>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 14, fontWeight: "700" },
  value: { fontSize: fontSize.title, fontWeight: "800" },
});
