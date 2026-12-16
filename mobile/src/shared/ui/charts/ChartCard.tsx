import { CircleHelp, Download } from "lucide-react-native";
import { useId, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type Svg from "react-native-svg";
import { useGuardedAction } from "../../hooks/useGuardedAction";
import { ActionButton } from "../ActionButton";
import { BottomSheet } from "../BottomSheet";
import { noSelect } from "../noSelect";
import { Body, Card, ErrorText } from "../Screen";
import { MIN_TOUCH, spacing, usePalette } from "../theme";
import { ChartImage, chartImage } from "./ChartImage";
import { BarChart, DonutChart, Meter } from "./Charts";
import { saveChartImage } from "./saveChartImage";
import { imageFileName, type ChartBlock, type ChartHelp } from "./chartSpec";
import { TrendChart } from "./TrendChart";

type Props = {
  title: string;
  /** Período e filtros em vigor: aparecem na imagem baixada. */
  context: string;
  help: ChartHelp;
  blocks: readonly ChartBlock[];
  /** Nada a mostrar: a frase entra no lugar do gráfico, e não há imagem para baixar. */
  empty?: boolean;
  testID: string;
};

function Block({ block: b }: { block: ChartBlock }) {
  const p = usePalette();
  switch (b.kind) {
    case "trend":
      return <TrendChart testID={b.testID} kind={b.style} data={b.data} unit={b.unit} summary={b.summary} color={b.color} />;
    case "donut":
      return <DonutChart testID={b.testID} data={b.data} order={b.order} unit={b.unit} />;
    case "bars":
      return <BarChart testID={b.testID} data={b.data} share={b.share} color={b.color} />;
    case "meter":
      return <Meter testID={b.testID} label={b.label} value={b.value} max={b.max} text={b.text} mark={b.mark} />;
    case "numbers":
      return (
        <View style={styles.numbers}>
          {b.items.map((i) => (
            <View key={i.id} style={styles.number} accessible accessibilityLabel={`${i.label}: ${i.text}`}>
              <Text style={[styles.value, { color: p.text }]}>{i.text}</Text>
              <Text style={[styles.label, { color: p.muted }]}>{i.label}</Text>
            </View>
          ))}
        </View>
      );
  }
}

function HelpSection({ title, children }: { title: string; children: string }) {
  const p = usePalette();
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.sectionTitle, { color: p.text }]}>{title}</Text>
      <Body muted>{children}</Body>
    </View>
  );
}

function HelpSheet({ title, help, onClose, testID }: { title: string; help: ChartHelp; onClose: () => void; testID: string }) {
  const p = usePalette();
  return (
    <BottomSheet visible testID={testID} title={title} onClose={onClose}>
      <HelpSection title="O que mostra">{help.shows}</HelpSection>
      <HelpSection title="Como ler">{help.read}</HelpSection>
      {help.terms ? (
        <View style={styles.section}>
          <Text accessibilityRole="header" style={[styles.sectionTitle, { color: p.text }]}>O que quer dizer cada nome</Text>
          {help.terms.map(([name, meaning]) => (
            <Text key={name} style={[styles.term, { color: p.muted }]}>
              <Text style={[styles.termName, { color: p.text }]}>{`${name}: `}</Text>
              {meaning}
            </Text>
          ))}
        </View>
      ) : null}
      <HelpSection title="De onde vêm os números">{help.source}</HelpSection>
      {help.care ? <HelpSection title="Cuidado ao usar">{help.care}</HelpSection> : null}
    </BottomSheet>
  );
}

const TODAY = () => new Date().toLocaleDateString("pt-BR");

/** Mostra a imagem como ela vai sair e baixa em PNG. */
function ImageSheet({ title, context, blocks, onClose, testID }: Pick<Props, "title" | "context" | "blocks" | "testID"> & { onClose: () => void }) {
  const p = usePalette();
  const svg = useRef<Svg>(null);
  const hostId = `imagem-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const [width, setWidth] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const image = { title, context, blocks, date: TODAY() };
  const save = useGuardedAction(async () => {
    setError(null);
    setNotice(null);
    try {
      setNotice(await saveChartImage(svg.current, hostId, imageFileName(title), chartImage(image).height));
    } catch {
      setError("Não foi possível gerar a imagem. Tente de novo.");
    }
  });
  return (
    <BottomSheet
      visible
      testID={testID}
      title="Imagem do gráfico"
      onClose={onClose}
      busy={save.isRunning}
      footer={<ActionButton testID={`${testID}-salvar`} label="Baixar imagem" variant="primary" disabled={width === 0} busy={save.isRunning} busyLabel="Gerando…" onPress={() => void save.trigger()} />}
    >
      <Body muted>Imagem em PNG, de fundo branco, para colar em textos e slides.</Body>
      <View nativeID={hostId} accessible accessibilityRole="image" accessibilityLabel={`Prévia: ${title}`} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={[styles.preview, { borderColor: p.border }]}>
        {width > 0 ? <ChartImage svgRef={svg} width={width} {...image} /> : null}
      </View>
      {notice ? <View accessibilityLiveRegion="polite"><Body>{notice}</Body></View> : null}
      <ErrorText>{error}</ErrorText>
    </BottomSheet>
  );
}

/** Cartão de todo gráfico: o título, "(?)" com a explicação e o botão de baixar a imagem. */
export function ChartCard({ title, context, help, blocks, empty = false, testID }: Props) {
  const p = usePalette();
  const [open, setOpen] = useState<"ajuda" | "imagem" | null>(null);
  const close = () => setOpen(null);
  return (
    <Card raised>
      <View style={styles.header}>
        <Text accessibilityRole="header" style={[styles.title, { color: p.text }]}>{title}</Text>
        <Pressable testID={`${testID}-ajuda`} accessibilityRole="button" accessibilityLabel={`O que significa: ${title}`} onPress={() => setOpen("ajuda")} style={({ pressed }) => [styles.icon, noSelect, { opacity: pressed ? 0.6 : 1 }]}>
          <CircleHelp size={22} color={p.primary} />
        </Pressable>
      </View>
      {empty ? <Body muted>Nada registrado neste período.</Body> : blocks.map((b, i) => <Block key={i} block={b} />)}
      {empty ? null : (
        <Pressable testID={`${testID}-imagem`} accessibilityRole="button" accessibilityLabel={`Baixar imagem: ${title}`} onPress={() => setOpen("imagem")} style={({ pressed }) => [styles.download, noSelect, { opacity: pressed ? 0.6 : 1 }]}>
          <Download size={18} color={p.primary} />
          <Text selectable={false} style={[styles.downloadText, { color: p.primary }]}>Baixar imagem</Text>
        </Pressable>
      )}
      {open === "ajuda" ? <HelpSheet testID={`${testID}-explicacao`} title={title} help={help} onClose={close} /> : null}
      {open === "imagem" ? <ImageSheet testID={`${testID}-folha`} title={title} context={context} blocks={blocks} onClose={close} /> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  title: { flex: 1, fontSize: 16, fontWeight: "700" },
  icon: { width: MIN_TOUCH, height: MIN_TOUCH, marginRight: -spacing.sm, marginVertical: -spacing.sm, alignItems: "center", justifyContent: "center" },
  download: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start" },
  downloadText: { fontSize: 15, fontWeight: "600" },
  numbers: { flexDirection: "row", gap: spacing.md },
  number: { flex: 1, gap: 2 },
  value: { fontSize: 22, fontWeight: "800" },
  label: { fontSize: 13, lineHeight: 18 },
  section: { gap: 4 },
  sectionTitle: { fontSize: 15, fontWeight: "700" },
  term: { fontSize: 15, lineHeight: 22 },
  termName: { fontWeight: "700" },
  preview: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 8, overflow: "hidden" },
});
