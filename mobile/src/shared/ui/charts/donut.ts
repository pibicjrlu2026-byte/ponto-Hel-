export type Arc = { index: number; path: string };
const TAU = Math.PI * 2;
const point = (c: number, r: number, a: number) => `${(c + r * Math.sin(a)).toFixed(3)} ${(c - r * Math.cos(a)).toFixed(3)}`;

/** Fatias de rosca no sentido horário, a partir do topo. Uma fatia só vira dois meios anéis. */
export function donutArcs(values: readonly number[], size: number, thickness: number): Arc[] {
  const total = values.reduce((a, b) => a + b, 0);
  if (total <= 0) return [];
  const c = size / 2;
  const outer = c - 1;
  const inner = outer - thickness;
  const ring = (from: number, to: number) => {
    const large = to - from > Math.PI ? 1 : 0;
    return `M${point(c, outer, from)}A${outer} ${outer} 0 ${large} 1 ${point(c, outer, to)}L${point(c, inner, to)}A${inner} ${inner} 0 ${large} 0 ${point(c, inner, from)}Z`;
  };
  let angle = 0;
  return values.flatMap((v, index) => {
    if (v <= 0) return [];
    const from = angle;
    angle += (v / total) * TAU;
    return [{ index, path: v === total ? ring(0, Math.PI) + ring(Math.PI, TAU) : ring(from, angle) }];
  });
}

export const percent = (part: number, total: number) => (total > 0 ? `${Math.round((part / total) * 100)}%` : "0%");
