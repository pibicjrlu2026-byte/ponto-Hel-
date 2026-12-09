import { StyleSheet, Text, View } from "react-native";
import { ActionButton } from "@/shared/ui/ActionButton";
import { OptionGroup } from "@/shared/ui/OptionGroup";
import { Body, Card, ErrorText, SectionTitle } from "@/shared/ui/Screen";
import { fontSize, spacing, usePalette } from "@/shared/ui/theme";
import { EXPORT_OPTIONS, formatBreakdown, formatValue, PERIOD_OPTIONS, type Indicator } from "../domain/insights";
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
  const periodText = s.period.de ? `De ${s.period.de} a ${s.period.ate}` : "Todo o histórico";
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
      <Body muted>{s.report ? `${periodText} · ${s.report.period.timeZone}` : periodText}</Body>
      <ErrorText>{s.error}</ErrorText>
      {s.error ? <ActionButton label="Tentar de novo" onPress={() => void s.reload()} /> : null}

      <SectionTitle>Exportar a base territorial</SectionTitle>
      <Body muted>Sem nomes, CPF, telefones ou endereços. Os pedidos de ajuda saem só como contagens por área de ~1 km e mês. O link abre no navegador e vale por 10 minutos.</Body>
      {EXPORT_OPTIONS.map((o) => (
        <View key={o.dataset} style={styles.exportRow}>
          <Body>{o.label}</Body>
          <View style={styles.buttons}>
            <View style={styles.flex}>
              <ActionButton label="CSV" disabled={s.download.isRunning} onPress={() => void s.download.trigger(o.dataset, "csv")} />
            </View>
            <View style={styles.flex}>
              <ActionButton label="GeoJSON" disabled={s.download.isRunning} onPress={() => void s.download.trigger(o.dataset, "geojson")} />
            </View>
          </View>
        </View>
      ))}

      <SectionTitle>Indicadores</SectionTitle>
      {s.report === null && !s.error ? <Body muted>Carregando…</Body> : null}
      {s.report?.indicators.map((i) => <IndicatorCard key={i.id} indicator={i} />)}
    </>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 14, fontWeight: "700" },
  value: { fontSize: fontSize.title, fontWeight: "800" },
  exportRow: { gap: spacing.xs },
  buttons: { flexDirection: "row", gap: spacing.sm },
  flex: { flexGrow: 1, flexBasis: 0 },
});
