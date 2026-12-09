import type { Territories } from "../../shared/territory/territory.js";
import { endOfDay, isDayKey, startOfDay } from "../../shared/territory/zonedTime.js";

/**
 * Recorte pedido pela equipe: período (dias no fuso do território) e, se
 * quiser, um território só. Sem datas, vale todo o histórico.
 */
export type InsightsFilter = {
  territory: string | null;
  /** Início (inclusivo) e fim (exclusivo), em ms; null = sem limite. */
  from: number | null;
  to: number | null;
  /** Os dias como vieram, para o rótulo da resposta. */
  fromDay: string | null;
  toDay: string | null;
  timeZone: string;
};

export type FilterInput = { de?: unknown; ate?: unknown; territorio?: unknown };

/** null quando algum campo veio inválido (território desconhecido, data errada, início depois do fim). */
export function parseFilter(input: FilterInput, territories: Territories): InsightsFilter | null {
  const blank = (v: unknown) => v === undefined || v === null || v === "";
  const territory = blank(input.territorio) ? null : territories.byId(String(input.territorio));
  if (!blank(input.territorio) && !territory) return null;
  if ((!blank(input.de) && !isDayKey(input.de)) || (!blank(input.ate) && !isDayKey(input.ate))) return null;
  const fromDay = blank(input.de) ? null : (input.de as string);
  const toDay = blank(input.ate) ? null : (input.ate as string);
  if (fromDay && toDay && fromDay > toDay) return null;
  const timeZone = (territory ?? territories.default).timeZone;
  return {
    territory: territory?.id ?? null,
    from: fromDay ? startOfDay(fromDay, timeZone) : null,
    to: toDay ? endOfDay(toDay, timeZone) : null,
    fromDay,
    toDay,
    timeZone,
  };
}

export const filterFromParams = (params: URLSearchParams, territories: Territories) =>
  parseFilter({ de: params.get("de"), ate: params.get("ate"), territorio: params.get("territorio") }, territories);

/** Sem datas no filtro, tudo entra; com datas, registro sem data fica de fora. */
export function inPeriod(ms: number | null, filter: Pick<InsightsFilter, "from" | "to">): boolean {
  if (filter.from === null && filter.to === null) return true;
  if (ms === null) return false;
  return (filter.from === null || ms >= filter.from) && (filter.to === null || ms < filter.to);
}

/** Para alertas anonimizados, que só guardam "AAAA-MM": entra se o mês cruza o período. */
export function monthInPeriod(month: string | null, filter: Pick<InsightsFilter, "fromDay" | "toDay">): boolean {
  if (!filter.fromDay && !filter.toDay) return true;
  if (!month) return false;
  return (!filter.fromDay || month >= filter.fromDay.slice(0, 7)) && (!filter.toDay || month <= filter.toDay.slice(0, 7));
}

export const inTerritory = (territoryId: string, filter: Pick<InsightsFilter, "territory">) => filter.territory === null || filter.territory === territoryId;
