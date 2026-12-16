/** Geometria da linha e das colunas no tempo. */
export type TrendPoint = { x: number; y: number };

/** Topo do eixo: um número redondo, igual ou maior que o maior valor, que divide ao meio sem quebrar. */
export function niceMax(max: number): number {
  if (max <= 2) return 2;
  const base = 10 ** Math.floor(Math.log10(max));
  for (const step of [1, 2, 4, 6, 8, 10]) {
    const top = step * base;
    if (top >= max && top % 2 === 0) return top;
  }
  return base * 10;
}

/** Centro de cada faixa na largura disponível. */
export function trendPoints(values: readonly number[], width: number, height: number, top: number): TrendPoint[] {
  const slot = width / Math.max(1, values.length);
  return values.map((v, i) => ({ x: slot * (i + 0.5), y: height - (v / top) * height }));
}

const f = (n: number) => n.toFixed(2);
export const linePath = (points: readonly TrendPoint[]) => points.map((p, i) => `${i ? "L" : "M"}${f(p.x)} ${f(p.y)}`).join("");
export const areaPath = (points: readonly TrendPoint[], height: number) =>
  points.length ? `${linePath(points)}L${f(points[points.length - 1]!.x)} ${f(height)}L${f(points[0]!.x)} ${f(height)}Z` : "";

/** Quais rótulos do eixo aparecem: no máximo `limit`, espaçados por igual, sempre com o primeiro. */
export function axisLabels(count: number, limit = 6): number[] {
  const step = Math.max(1, Math.ceil(count / limit));
  return Array.from({ length: count }, (_, i) => i).filter((i) => i % step === 0);
}
