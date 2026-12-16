import type { ReactNode } from "react";
import { Platform } from "react-native";
import Svg, { Circle, G, Line, Path, Rect, Text } from "react-native-svg";
import { donutArcs, percent } from "./donut";
import { SERIES } from "./seriesColors";
import { wrapText, type ChartBlock } from "./chartSpec";
import { areaPath, axisLabels, linePath, niceMax, trendPoints } from "./trend";

/** Largura em pixels da imagem: nítida numa página A4 ou num slide. */
export const IMAGE_WIDTH = 1200;
const EDGE = 60;
const INNER = IMAGE_WIDTH - EDGE * 2;
const GAP = 44;
// Sempre clara: vai para documento e slide, de fundo branco.
const INK = { text: "#211A21", muted: "#5F5560", grid: "#E4DEE4", axis: "#8B808B", track: "#F0ECF0", paper: "#FFFFFF" };
const COLORS = SERIES.light;
const FONT = Platform.select({ web: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif", default: undefined });
const NUMBER = new Intl.NumberFormat("pt-BR");

type Drawn = { height: number; node: ReactNode };
type WriteProps = { x: number; y: number; size: number; children: string; bold?: boolean; color?: string; anchor?: "start" | "middle" | "end" };
const Write = ({ x, y, size, children, bold, color = INK.text, anchor = "start" }: WriteProps) => (
  <Text x={x} y={y} fontSize={size} fontWeight={bold ? "700" : "400"} fontFamily={FONT} fill={color} textAnchor={anchor}>{children}</Text>
);

function trend(b: Extract<ChartBlock, { kind: "trend" }>): Drawn {
  const [left, top, height] = [64, 70, 400];
  const plot = INNER - left;
  const values = b.data.map((d) => d.count);
  const max = niceMax(Math.max(0, ...values));
  const points = trendPoints(values, plot, height, max);
  const slot = plot / Math.max(1, values.length);
  const column = Math.max(4, Math.min(72, slot * 0.6));
  const fill = COLORS[b.color ?? 0]!;
  const total = values.reduce((a, v) => a + v, 0);
  const peak = values.indexOf(Math.max(...values));
  // Com muitas faixas, só o maior valor e o último: um número em cada ponto vira borrão.
  const labelled = (i: number) => values[i]! > 0 && (slot >= 56 || i === peak || (i === values.length - 1 && Math.abs(i - peak) * slot > 60));
  return {
    height: top + height + 46,
    node: (
      <>
        <Write x={0} y={26} size={26} bold>{b.summary ?? `Total: ${NUMBER.format(total)} ${total === 1 ? b.unit[0] : b.unit[1]}`}</Write>
        <G x={left} y={top}>
          {[max, max / 2, 0].map((n, i) => (
            <G key={n}>
              <Line x1={0} x2={plot} y1={(height / 2) * i} y2={(height / 2) * i} stroke={n ? INK.grid : INK.axis} strokeWidth={2} />
              <Write x={-16} y={(height / 2) * i + 8} size={22} color={INK.muted} anchor="end">{NUMBER.format(n)}</Write>
            </G>
          ))}
          {b.style === "linha" ? (
            <>
              <Path d={areaPath(points, height)} fill={fill} opacity={0.14} />
              <Path d={linePath(points)} fill="none" stroke={fill} strokeWidth={5} strokeLinejoin="round" strokeLinecap="round" />
              {points.map((pt, i) => (labelled(i) ? <Circle key={b.data[i]!.id} cx={pt.x} cy={pt.y} r={8} fill={fill} stroke={INK.paper} strokeWidth={3} /> : null))}
            </>
          ) : (
            points.map((pt, i) => (values[i] ? <Rect key={b.data[i]!.id} x={pt.x - column / 2} y={pt.y} width={column} height={height - pt.y} rx={Math.min(6, (height - pt.y) / 2)} fill={fill} /> : null))
          )}
          {points.map((pt, i) => (labelled(i) ? <Write key={`v-${b.data[i]!.id}`} x={pt.x} y={pt.y - 16} size={22} bold anchor="middle">{NUMBER.format(values[i]!)}</Write> : null))}
          {axisLabels(values.length, 12).map((i) => <Write key={`x-${b.data[i]!.id}`} x={points[i]!.x} y={height + 36} size={20} color={INK.muted} anchor="middle">{b.data[i]!.label}</Write>)}
        </G>
      </>
    ),
  };
}

function donut(b: Extract<ChartBlock, { kind: "donut" }>): Drawn {
  const size = 380;
  const row = 54;
  const slices = [...b.data].sort((a, c) => b.order.indexOf(a.id) - b.order.indexOf(c.id));
  const total = slices.reduce((n, s) => n + s.count, 0);
  const color = (id: string) => COLORS[Math.max(0, b.order.indexOf(id)) % COLORS.length]!;
  const height = Math.max(size, slices.length * row);
  const first = (height - slices.length * row) / 2;
  return {
    height,
    node: (
      <>
        <G y={(height - size) / 2}>
          {donutArcs(slices.map((s) => s.count), size, 70).map((a) => <Path key={slices[a.index]!.id} d={a.path} fill={color(slices[a.index]!.id)} stroke={INK.paper} strokeWidth={slices[a.index]!.count === total ? 0 : 4} />)}
          <Write x={size / 2} y={size / 2 + 12} size={64} bold anchor="middle">{NUMBER.format(total)}</Write>
          <Write x={size / 2} y={size / 2 + 48} size={24} color={INK.muted} anchor="middle">{b.unit ?? "pontos"}</Write>
        </G>
        {slices.map((s, i) => (
          <G key={s.id} x={size + 70} y={first + i * row}>
            <Rect y={14} width={26} height={26} rx={6} fill={color(s.id)} />
            <Write x={44} y={36} size={26}>{s.label}</Write>
            <Write x={INNER - size - 70} y={36} size={26} bold anchor="end">{`${NUMBER.format(s.count)} · ${percent(s.count, total)}`}</Write>
          </G>
        ))}
      </>
    ),
  };
}

function bars(b: Extract<ChartBlock, { kind: "bars" }>): Drawn {
  const row = 76;
  const max = Math.max(1, ...b.data.map((d) => d.count));
  const total = b.data.reduce((n, d) => n + d.count, 0);
  return {
    height: b.data.length * row - 16,
    node: b.data.map((d, i) => (
      <G key={d.id} y={i * row}>
        <Write x={0} y={26} size={26}>{d.label}</Write>
        <Write x={INNER} y={26} size={26} bold anchor="end">{b.share === false ? NUMBER.format(d.count) : `${NUMBER.format(d.count)} · ${percent(d.count, total)}`}</Write>
        <Rect y={40} width={INNER} height={20} rx={6} fill={INK.track} />
        {d.count > 0 ? <Rect y={40} width={Math.max(6, (d.count / max) * INNER)} height={20} rx={6} fill={COLORS[b.color ?? 0]!} /> : null}
      </G>
    )),
  };
}

function meter(b: Extract<ChartBlock, { kind: "meter" }>): Drawn {
  return {
    height: b.mark ? 96 : 64,
    node: (
      <>
        <Write x={0} y={26} size={26}>{b.label}</Write>
        <Write x={INNER} y={26} size={30} bold anchor="end">{b.text}</Write>
        <Rect y={44} width={INNER} height={20} rx={6} fill={INK.track} />
        {b.value ? <Rect y={44} width={Math.min(1, b.value / b.max) * INNER} height={20} rx={6} fill={COLORS[0]} /> : null}
        {b.mark ? (
          <>
            <Rect x={(b.mark.value / b.max) * INNER - 2} y={38} width={4} height={32} fill={INK.text} />
            <Write x={0} y={94} size={20} color={INK.muted}>{b.mark.label}</Write>
          </>
        ) : null}
      </>
    ),
  };
}

function numbers(b: Extract<ChartBlock, { kind: "numbers" }>): Drawn {
  const width = INNER / b.items.length;
  const lines = b.items.map((i) => wrapText(i.label, width - 30, 24));
  return {
    height: 70 + Math.max(...lines.map((l) => l.length)) * 32,
    node: b.items.map((item, i) => (
      <G key={item.id} x={i * width}>
        <Write x={0} y={46} size={52} bold>{item.text}</Write>
        {lines[i]!.map((l, n) => <Write key={l} x={0} y={88 + n * 32} size={24} color={INK.muted}>{l}</Write>)}
      </G>
    )),
  };
}

function draw(b: ChartBlock): Drawn {
  switch (b.kind) {
    case "trend":
      return trend(b);
    case "donut":
      return donut(b);
    case "bars":
      return bars(b);
    case "meter":
      return meter(b);
    case "numbers":
      return numbers(b);
  }
}

type Props = { title: string; /** Período e filtros: a imagem precisa se explicar fora do app. */ context: string; blocks: readonly ChartBlock[]; date: string };

/** A altura depende do conteúdo; `node` desenha tudo num sistema de 1200 de largura. */
export function chartImage({ title, context, blocks, date }: Props): Drawn {
  const titleLines = wrapText(title, INNER, 44);
  const contextLines = wrapText(context, INNER, 24);
  let y = EDGE + titleLines.length * 52;
  const contextY = y;
  y += contextLines.length * 32 + GAP;
  const body = blocks.map((b, i) => {
    const drawn = draw(b);
    const at = y;
    y += drawn.height + GAP;
    return <G key={i} x={EDGE} y={at}>{drawn.node}</G>;
  });
  const height = Math.ceil(y + 24 + EDGE / 2);
  return {
    height,
    node: (
      <>
        <Rect width={IMAGE_WIDTH} height={height} fill={INK.paper} />
        {titleLines.map((l, i) => <Write key={l} x={EDGE} y={EDGE + 36 + i * 52} size={44} bold>{l}</Write>)}
        {contextLines.map((l, i) => <Write key={l} x={EDGE} y={contextY + 24 + i * 32} size={24} color={INK.muted}>{l}</Write>)}
        {body}
        <Write x={EDGE} y={height - EDGE / 2} size={20} color={INK.muted}>{`Ponto Helô · dados de ${date}`}</Write>
      </>
    ),
  };
}

/** O desenho pronto para virar imagem. */
export function ChartImage({ width, svgRef, ...props }: Props & { width: number; svgRef: React.Ref<Svg> }) {
  const { height, node } = chartImage(props);
  return <Svg ref={svgRef} width={width} height={(width * height) / IMAGE_WIDTH} viewBox={`0 0 ${IMAGE_WIDTH} ${height}`}>{node}</Svg>;
}
