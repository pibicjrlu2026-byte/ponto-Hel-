import { Download, FileText, Map, MapPinned, ShieldCheck } from "lucide-react-native";
import { StyleSheet, Text, View } from "react-native";
import { currentTerritory } from "@/shared/config/territory";
import { ActionButton } from "@/shared/ui/ActionButton";
import { OptionGroup } from "@/shared/ui/OptionGroup";
import { Body, Card, ErrorText, SectionTitle } from "@/shared/ui/Screen";
import { fontSize, radius, spacing, usePalette } from "@/shared/ui/theme";
import { EXPORT_OPTIONS, formatPeriodLabel, PERIOD_OPTIONS, type ExportDataset } from "../domain/insights";
import { useInsights } from "../hooks/useInsights";

const ALL = "__todos__";
const DATASET_DETAILS: Record<ExportDataset, { description: string; icon: typeof Map }> = {
  pontos: { description: "Cadastro dos pontos de acolhimento.", icon: MapPinned },
  comercios: { description: "Comércios registrados no mapeamento.", icon: Map },
  alertas: { description: "Contagens de pedidos por área, sem dados pessoais.", icon: FileText },
};

function DownloadButton({ label, onPress, busy }: { label: string; onPress: () => void; busy: boolean }) {
  return (
    <View style={styles.downloadButton}>
      <ActionButton label={label} disabled={busy} onPress={onPress} />
    </View>
  );
}

/** Tela exclusiva para gerar arquivos da base territorial, sem dados pessoais. */
export function ExportPanel() {
  const s = useInsights();
  const p = usePalette();
  const territories = s.report?.territories ?? [];
  const territoryName = territories.find((territory) => territory.id === s.territory)?.name ?? currentTerritory().name;

  return (
    <>
      <Card highlighted raised>
        <View style={styles.heroRow}>
          <View style={[styles.heroIcon, { backgroundColor: p.primary }]}>
            <Download size={23} color={p.onPrimary} strokeWidth={2.5} />
          </View>
          <View style={styles.heroCopy}>
            <Text style={[styles.heroTitle, { color: p.text }]}>Arquivos da base</Text>
            <Text style={[styles.heroDescription, { color: p.muted }]}>Dados agregados, prontos para análise.</Text>
          </View>
        </View>
        <View style={styles.privacyRow}>
          <ShieldCheck size={17} color={p.success} />
          <Text style={[styles.privacyText, { color: p.success }]}>Sem nomes, documentos, telefones ou endereços</Text>
        </View>
      </Card>

      <SectionTitle>Período</SectionTitle>
      <OptionGroup options={PERIOD_OPTIONS} value={s.preset} onChange={s.setPreset} />
      {territories.length > 1 ? (
        <>
          <SectionTitle>Área</SectionTitle>
          <OptionGroup
            direction="column"
            options={[{ value: ALL, label: "Todos os territórios" }, ...territories.map((territory) => ({ value: territory.id, label: territory.name }))]}
            value={s.territory ?? ALL}
            onChange={(value) => s.setTerritory(value === ALL ? null : value)}
          />
        </>
      ) : null}
      <Body muted>{`${formatPeriodLabel(s.period)} · ${territoryName}`}</Body>
      <ErrorText>{s.error}</ErrorText>
      {s.error ? <ActionButton label="Tentar de novo" onPress={() => void s.reload()} /> : null}

      <SectionTitle>Escolha um arquivo</SectionTitle>
      <View style={styles.datasetList}>
        {EXPORT_OPTIONS.map((option) => {
          const detail = DATASET_DETAILS[option.dataset];
          const Icon = detail.icon;
          return (
            <Card key={option.dataset} raised>
              <View style={styles.datasetHeader}>
                <View style={[styles.datasetIcon, { backgroundColor: p.primarySurface }]}><Icon size={21} color={p.primary} /></View>
                <View style={styles.datasetCopy}>
                  <Text style={[styles.datasetTitle, { color: p.text }]}>{option.label}</Text>
                  <Text style={[styles.datasetDescription, { color: p.muted }]}>{detail.description}</Text>
                </View>
              </View>
              <View style={styles.downloadRow}>
                <DownloadButton label="CSV" busy={s.download.isRunning} onPress={() => void s.download.trigger(option.dataset, "csv")} />
                <DownloadButton label="GeoJSON" busy={s.download.isRunning} onPress={() => void s.download.trigger(option.dataset, "geojson")} />
              </View>
            </Card>
          );
        })}
      </View>
      <Text style={[styles.expiration, { color: p.muted }]}>O link de download é temporário e expira em 10 minutos.</Text>
    </>
  );
}

const styles = StyleSheet.create({
  heroRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  heroIcon: { width: 48, height: 48, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  heroCopy: { flex: 1, gap: 3 },
  heroTitle: { fontSize: fontSize.cardTitle, fontWeight: "800" },
  heroDescription: { fontSize: fontSize.body, lineHeight: 21 },
  privacyRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  privacyText: { flex: 1, fontSize: 13, fontWeight: "700" },
  datasetList: { gap: spacing.sm },
  datasetHeader: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  datasetIcon: { width: 42, height: 42, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  datasetCopy: { flex: 1, gap: 3 },
  datasetTitle: { fontSize: fontSize.cardTitle - 2, fontWeight: "800" },
  datasetDescription: { fontSize: 14, lineHeight: 19 },
  downloadRow: { flexDirection: "row", gap: spacing.sm },
  downloadButton: { flex: 1 },
  expiration: { fontSize: 13, textAlign: "center" },
});
