import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { noSelect } from "../noSelect";
import { spacing, useIsDark, usePalette } from "../theme";
import { donutArcs, percent } from "./donut";
import { SERIES } from "./seriesColors";

export type ChartSlice = { id: string; label: string; count: number };
const SIZE = 176;
const THICKNESS = 30;

/** Rosca com legenda em tabela (nome, número e parte do total). Tocar numa linha destaca a fatia. */
export function DonutChart({ data, order, testID }: { data: readonly ChartSlice[]; /** Todas as categorias, para a cor não mudar com o filtro. */ order: readonly string[]; testID?: string }) {
  const p = usePalette();
  const colors = SERIES[useIsDark() ? "dark" : "light"];
  const [focus, setFocus] = useState<string | null>(null);
  const slices = [...data].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  const total = slices.reduce((sum, s) => sum + s.count, 0);
  const color = (id: string) => colors[Math.max(0, order.indexOf(id)) % colors.length]!;
  const focused = slices.find((s) => s.id === focus);
  return (
    <View testID={testID} style={styles.donut}>
      <View style={styles.ring} accessible accessibilityLabel={slices.map((s) => `${s.label}: ${s.count}`).join(", ")}>
        <Svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
          {donutArcs(slices.map((s) => s.count), SIZE, THICKNESS).map((a) => {
            const s = slices[a.index]!;
            return <Path key={s.id} d={a.path} fill={color(s.id)} stroke={p.elevated} strokeWidth={2} opacity={focus && focus !== s.id ? 0.3 : 1} onPress={() => setFocus((f) => (f === s.id ? null : s.id))} />;
          })}
        </Svg>
        <View pointerEvents="none" style={styles.center}>
          <Text style={[styles.total, { color: p.text }]}>{focused?.count ?? total}</Text>
          <Text numberOfLines={2} style={[styles.caption, { color: p.muted }]}>{focused?.label ?? "pontos"}</Text>
        </View>
      </View>
      <View style={styles.legend}>
        {slices.map((s) => (
          <Pressable key={s.id} accessibilityRole="button" accessibilityState={{ selected: focus === s.id }} accessibilityLabel={`${s.label}: ${s.count}, ${percent(s.count, total)}`} onPress={() => setFocus((f) => (f === s.id ? null : s.id))} style={[styles.legendRow, noSelect, focus === s.id && { backgroundColor: p.primarySurface }]}>
            <View style={[styles.swatch, { backgroundColor: color(s.id) }]} />
            <Text selectable={false} style={[styles.legendLabel, { color: p.text }]}>{s.label}</Text>
            <Text selectable={false} style={[styles.legendValue, { color: p.muted }]}>{`${s.count} · ${percent(s.count, total)}`}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

/** Barras horizontais de uma cor só: o comprimento é o dado e o número fica ao lado. */
export function BarChart({ data, testID }: { data: readonly ChartSlice[]; testID?: string }) {
  const p = usePalette();
  const fill = SERIES[useIsDark() ? "dark" : "light"][0];
  const max = Math.max(1, ...data.map((d) => d.count));
  const total = data.reduce((sum, d) => sum + d.count, 0);
  return (
    <View testID={testID} style={styles.bars}>
      {data.map((d) => (
        <View key={d.id} accessible accessibilityLabel={`${d.label}: ${d.count}, ${percent(d.count, total)}`} style={styles.bar}>
          <View style={styles.barHead}>
            <Text style={[styles.legendLabel, { color: p.text }]}>{d.label}</Text>
            <Text style={[styles.legendValue, { color: p.muted }]}>{`${d.count} · ${percent(d.count, total)}`}</Text>
          </View>
          <View style={[styles.track, { backgroundColor: p.surface }]}>
            <View style={[styles.fill, { backgroundColor: fill, width: `${(d.count / max) * 100}%` }]} />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  donut: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "center", gap: spacing.md },
  ring: { width: SIZE, height: SIZE },
  center: { position: "absolute", top: 0, right: THICKNESS + 8, bottom: 0, left: THICKNESS + 8, alignItems: "center", justifyContent: "center" },
  total: { fontSize: 28, fontWeight: "800" },
  caption: { fontSize: 12, textAlign: "center" },
  legend: { flexGrow: 1, flexBasis: 220 },
  legendRow: { minHeight: 40, flexDirection: "row", alignItems: "center", gap: spacing.sm, borderRadius: 8, paddingHorizontal: 6 },
  swatch: { width: 12, height: 12, borderRadius: 3 },
  legendLabel: { flex: 1, fontSize: 14, lineHeight: 19 },
  legendValue: { fontSize: 14, fontWeight: "600" },
  bars: { gap: spacing.sm + 2 },
  bar: { gap: 5 },
  barHead: { flexDirection: "row", gap: spacing.sm },
  track: { height: 10, borderRadius: 4, overflow: "hidden" },
  fill: { height: 10, borderTopRightRadius: 4, borderBottomRightRadius: 4 },
});
