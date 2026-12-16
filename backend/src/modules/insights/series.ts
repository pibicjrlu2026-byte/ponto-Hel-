import type { Territories } from "../../shared/territory/territory.js";
import { dayKey } from "../../shared/territory/zonedTime.js";
import { helpRequests, requestInFilter } from "./exportRows.js";
import { inPeriod, inTerritory, type InsightsFilter } from "./filter.js";
import type { MetricsData } from "./metrics.js";

/**
 * Evolução no tempo para os gráficos: contagens por dia, semana ou mês, conforme
 * o tamanho do período. Só totais, nunca um registro individual.
 */
export type SeriesUnit = "day" | "week" | "month";
export type MetricsSeries = {
  unit: SeriesUnit;
  /** Início de cada faixa: "AAAA-MM-DD", ou "AAAA-MM" por mês. */
  buckets: string[];
  lines: { id: string; values: number[] }[];
};

const DAY_MS = 24 * 60 * 60_000;
const MAX_DAYS = 31;
const MAX_WEEK_DAYS = 120;
const MAX_MONTHS = 60;

const toMs = (day: string) => Date.parse(`${day}T00:00:00Z`);
const toDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** Um acontecimento: o dia, ou só o mês nos alertas já anonimizados. */
type Happening = { day: string; count: number } | { month: string; count: number };

export function computeSeries(data: MetricsData, territories: Territories, filter: InsightsFilter, now: number): MetricsSeries {
  const at = (ms: number): Happening => ({ day: dayKey(ms, filter.timeZone), count: 1 });
  const territoryOf = new Map(data.points.map((p) => [p.id, territories.idOf(p.territory)]));
  const dayIn = (day: string) => (!filter.fromDay || day >= filter.fromDay) && (!filter.toDay || day <= filter.toDay);
  const usage = data.usage.filter((u) => inTerritory(u.territory, filter) && dayIn(u.day));

  const happenings: Record<string, Happening[]> = {
    pedidos: helpRequests(data.alerts, data.points, territories, filter.timeZone)
      .filter((r) => requestInFilter(r, filter))
      .flatMap((r): Happening[] => (r.createdAt !== null ? [at(r.createdAt)] : r.month ? [{ month: r.month, count: 1 }] : [])),
    cadastros: data.points.flatMap((p) => (p.createdAt !== null && inTerritory(territories.idOf(p.territory), filter) && inPeriod(p.createdAt, filter) ? [at(p.createdAt)] : [])),
    formacoes: data.trainingResults.flatMap((t) =>
      t.type === "concluida" && t.at !== null && inTerritory(territoryOf.get(t.pointId) ?? territories.default.id, filter) && inPeriod(t.at, filter) ? [at(t.at)] : [],
    ),
    mapa: usage.map((u) => ({ day: u.day, count: u.mapOpens })),
    rotas: usage.map((u) => ({ day: u.day, count: u.routesStarted })),
  };

  const today = dayKey(now, filter.timeZone);
  const days = Object.values(happenings).flat().map((h) => ("day" in h ? h.day : `${h.month}-01`));
  const to = filter.toDay ?? today;
  const from = filter.fromDay ?? days.reduce((min, d) => (d < min ? d : min), to);
  const span = Math.round((toMs(to) - toMs(from)) / DAY_MS) + 1;
  const unit: SeriesUnit = span <= MAX_DAYS ? "day" : span <= MAX_WEEK_DAYS ? "week" : "month";

  const buckets: string[] = [];
  if (unit === "month") {
    const index = (day: string) => Number(day.slice(0, 4)) * 12 + Number(day.slice(5, 7)) - 1;
    for (let i = Math.max(index(from), index(to) - MAX_MONTHS + 1); i <= index(to); i++) buckets.push(`${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}`);
  } else {
    const step = (unit === "week" ? 7 : 1) * DAY_MS;
    for (let ms = toMs(from); ms <= toMs(to); ms += step) buckets.push(toDay(ms));
  }
  const indexOf = (h: Happening): number => {
    if (unit === "month") return buckets.indexOf("day" in h ? h.day.slice(0, 7) : h.month);
    // Só o mês é conhecido: não dá para dizer o dia nem a semana.
    if (!("day" in h)) return -1;
    return Math.floor((toMs(h.day) - toMs(from)) / DAY_MS / (unit === "week" ? 7 : 1));
  };
  const lines = Object.entries(happenings).map(([id, list]) => {
    const values = buckets.map(() => 0);
    for (const h of list) {
      const i = indexOf(h);
      if (i >= 0 && i < values.length) values[i]! += h.count;
    }
    return { id, values };
  });
  return { unit, buckets, lines };
}
