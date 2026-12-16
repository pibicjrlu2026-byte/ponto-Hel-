import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Line, Path, Rect } from "react-native-svg";
import { Enter } from "../motion";
import { noSelect } from "../noSelect";
import { spacing, useIsDark, usePalette } from "../theme";
import { SERIES } from "./seriesColors";
import { areaPath, axisLabels, linePath, niceMax, trendPoints } from "./trend";

type Props = {
  /** Um valor por faixa, do mais antigo para o mais novo. */
  data: readonly { id: string; label: string; count: number }[];
  /** "linha" para evolução contínua; "colunas" para contagens por mês ou por nota. */
  kind: "linha" | "colunas";
  /** [singular, plural] */
  unit: readonly [string, string];
  /** Texto quando nada está selecionado; sem ele, mostra o total. */
  summary?: string;
  /** Cor fixa do assunto (posição em SERIES), igual em todos os gráficos. */
  color?: number;
  testID?: string;
};

const HEIGHT = 140;
const AXIS = 30;
const MAX_COLUMN = 24;
const NUMBER = new Intl.NumberFormat("pt-BR");

/** Evolução no tempo. Tocar (ou passar o mouse) numa faixa mostra o número dela no topo. */
export function TrendChart({ data, kind, unit, summary, color = 0, testID }: Props) {
  const p = usePalette();
  const fill = SERIES[useIsDark() ? "dark" : "light"][color]!;
  const [width, setWidth] = useState(0);
  const [focus, setFocus] = useState<number | null>(null);
  const plot = Math.max(0, width - AXIS);
  const values = data.map((d) => d.count);
  const total = values.reduce((a, b) => a + b, 0);
  const top = niceMax(Math.max(0, ...values));
  const points = trendPoints(values, plot, HEIGHT, top);
  const slot = plot / Math.max(1, data.length);
  const column = Math.max(2, Math.min(MAX_COLUMN, slot - 2));
  const focused = focus === null ? undefined : data[focus];
  const count = (n: number) => `${NUMBER.format(n)} ${n === 1 ? unit[0] : unit[1]}`;
  const shown = axisLabels(data.length, Math.max(2, Math.floor(plot / 52)));
  return (
    <View testID={testID} style={styles.wrap} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <Text accessibilityLiveRegion="polite" style={[styles.readout, { color: p.text }]}>
        {focused ? `${focused.label}: ${count(focused.count)}` : (summary ?? `Total: ${count(total)}`)}
      </Text>
      {plot > 0 ? (
        <Enter from="none">
          <View style={styles.row}>
            <View style={styles.axis}>
              {[top, top / 2, 0].map((n) => <Text key={n} style={[styles.tick, { color: p.muted }]}>{NUMBER.format(n)}</Text>)}
            </View>
            <View style={{ width: plot, height: HEIGHT }} accessible accessibilityRole="image" accessibilityLabel={data.filter((d) => d.count > 0).map((d) => `${d.label}: ${d.count}`).join(", ") || "Sem registros"}>
              <Svg width={plot} height={HEIGHT}>
                {[0, HEIGHT / 2].map((y) => <Line key={y} x1={0} x2={plot} y1={y + 0.5} y2={y + 0.5} stroke={p.border} strokeWidth={1} />)}
                {kind === "linha" ? (
                  <>
                    <Path d={areaPath(points, HEIGHT)} fill={fill} opacity={0.14} />
                    <Path d={linePath(points)} fill="none" stroke={fill} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
                    {focus !== null && points[focus] ? (
                      <>
                        <Line x1={points[focus].x} x2={points[focus].x} y1={0} y2={HEIGHT} stroke={p.muted} strokeWidth={1} />
                        <Circle cx={points[focus].x} cy={points[focus].y} r={5} fill={fill} stroke={p.elevated} strokeWidth={2} />
                      </>
                    ) : null}
                  </>
                ) : (
                  points.map((pt, i) =>
                    values[i] ? (
                      <Rect key={data[i]!.id} x={pt.x - column / 2} y={pt.y} width={column} height={HEIGHT - pt.y + 4} rx={Math.min(4, column / 2)} fill={fill} opacity={focus === null || focus === i ? 1 : 0.4} />
                    ) : null,
                  )
                )}
                <Line x1={0} x2={plot} y1={HEIGHT - 0.5} y2={HEIGHT - 0.5} stroke={p.inputBorder} strokeWidth={1} />
              </Svg>
              <View style={styles.hits} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
                {data.map((d, i) => (
                  <Pressable key={d.id} testID={testID ? `${testID}-${d.id}` : undefined} focusable={false} style={[styles.hit, noSelect]} onHoverIn={() => setFocus(i)} onHoverOut={() => setFocus(null)} onPress={() => setFocus((f) => (f === i ? null : i))} />
                ))}
              </View>
            </View>
          </View>
          <View style={[styles.labels, { width: plot }]}>
            {shown.map((i) => (
              <Text key={data[i]!.id} numberOfLines={1} style={[styles.tick, styles.label, { color: p.muted, left: points[i]!.x - 26 }]}>{data[i]!.label}</Text>
            ))}
          </View>
        </Enter>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm, minHeight: HEIGHT + 56 },
  readout: { fontSize: 15, fontWeight: "700" },
  row: { flexDirection: "row" },
  axis: { width: AXIS, height: HEIGHT, justifyContent: "space-between", marginVertical: -7 },
  tick: { fontSize: 11, lineHeight: 14 },
  hits: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, flexDirection: "row" },
  hit: { flex: 1 },
  labels: { height: 18, marginLeft: AXIS, marginTop: 4 },
  label: { position: "absolute", width: 52, textAlign: "center" },
});
