import type { SafePoint } from "@/features/points/domain/types";
import { distanceInMeters, type Coordinates } from "@/shared/geo/geo";
import { parseSchedule, scheduleRanges } from "@/shared/schedule/weeklySchedule";

/**
 * Filtros e lista dos pontos (issue #114). O horário é texto livre do
 * cadastro ("seg a sáb, 7h às 20h"): o leitor entende os formatos comuns e,
 * se não entender, o ponto fica como "horário não informado" (nunca
 * aparece como aberto sem certeza).
 */

const MINUTES_PER_DAY = 24 * 60;
const DAYS_IN_WEEK = 7;
const ALL_DAYS: ReadonlySet<number> = new Set([0, 1, 2, 3, 4, 5, 6]);

/** Dias (0 = domingo) e faixas em minutos desde a meia-noite; fim menor que o início passa da meia-noite. */
export type HoursGroup = { days: ReadonlySet<number> | null; ranges: [number, number][] };
export type Schedule = HoursGroup[];

const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();

const day = (name: string) => `(?<${name}>dom(?:ingo)?|seg(?:unda)?|ter(?:ca)?|qua(?:rta)?|qui(?:nta)?|sex(?:ta)?|sab(?:ado)?)(?:[- ]?feira)?(?![a-z])\\.?`;
const time = (h: string, m: string) => `(?<${h}>\\d{1,2})(?:(?::|h)(?<${m}>\\d{2}))?\\s*(?:h(?:rs?)?)?`;
const UNTIL = "\\s*(?:-|–|a|as|ate)\\s*";
const TOKEN = new RegExp(
  [
    "(?<all>todos os dias|todo dia|diariamente)",
    `(?<range>\\b${day("from")}${UNTIL}${day("to")})`,
    `(?<time>\\b${time("h1", "m1")}${UNTIL}${time("h2", "m2")})`,
    "(?<fullday>\\b24\\s*(?:h|horas)\\b)",
    `\\b${day("single")}`,
  ].join("|"),
  "g",
);

const DAY_INDEX: Record<string, number> = { dom: 0, seg: 1, ter: 2, qua: 3, qui: 4, sex: 5, sab: 6 };
const dayOf = (word: string) => DAY_INDEX[word.slice(0, 3)]!;

function dayRange(from: number, to: number): number[] {
  const days = [from];
  for (let d = from; d !== to; ) {
    d = (d + 1) % DAYS_IN_WEEK;
    days.push(d);
  }
  return days;
}

const toMinutes = (h: string, m: string | undefined) => Number(h) * 60 + Number(m ?? 0);
const validTime = (minutes: number) => minutes >= 0 && minutes <= MINUTES_PER_DAY;

/** Lê o horário do cadastro; null quando não dá para entender. */
export function parseHours(text: string | null): Schedule | null {
  if (!text) return null;
  const groups: { days: Set<number> | null; ranges: [number, number][] }[] = [];
  let days: Set<number> | null = null;
  let daysFresh = false;

  const addDays = (list: Iterable<number>) => {
    if (!daysFresh) days = new Set();
    daysFresh = true;
    for (const d of list) days!.add(d);
  };
  const addRange = (range: [number, number]) => {
    if (daysFresh) groups.push({ days, ranges: [range] });
    else if (groups.length) groups[groups.length - 1]!.ranges.push(range);
    else groups.push({ days: null, ranges: [range] });
    daysFresh = false;
  };

  for (const m of normalize(text).matchAll(TOKEN)) {
    const g = m.groups!;
    if (g.all) addDays(ALL_DAYS);
    else if (g.range) addDays(dayRange(dayOf(g.from!), dayOf(g.to!)));
    else if (g.time) {
      const start = toMinutes(g.h1!, g.m1);
      const end = toMinutes(g.h2!, g.m2);
      if (!validTime(start) || !validTime(end)) return null;
      addRange([start, end]);
    } else if (g.fullday) addRange([0, MINUTES_PER_DAY]);
    else if (g.single) addDays([dayOf(g.single)]);
  }

  // Dias depois do horário ("8h às 18h, seg a sex") valem para o horário sem dias.
  if (daysFresh) {
    const undated = groups.filter((x) => x.days === null);
    if (!undated.length) return null;
    for (const x of undated) x.days = days;
  }
  return groups.length ? groups : null;
}

function openInGroup(group: HoursGroup, day: number, minute: number): boolean {
  const has = (d: number) => group.days === null || group.days.has(d);
  const yesterday = (day + DAYS_IN_WEEK - 1) % DAYS_IN_WEEK;
  return group.ranges.some(([start, end]) => {
    if (start === end) return has(day);
    if (start < end) return has(day) && minute >= start && minute < end;
    return (has(day) && minute >= start) || (has(yesterday) && minute < end);
  });
}

export function isOpenAt(schedule: Schedule, at: Date): boolean {
  const minute = at.getHours() * 60 + at.getMinutes();
  return schedule.some((g) => openInGroup(g, at.getDay(), minute));
}

export type OpenStatus = "aberto" | "fechado" | "desconhecido";

/** Horário estruturado do cadastro (points.schedule, issue #179) no formato do leitor. */
export function fromWeeklySchedule(value: unknown): Schedule | null {
  const weekly = parseSchedule(value);
  return weekly ? scheduleRanges(weekly).map((r) => ({ days: new Set(r.days), ranges: [[r.start, r.end]] })) : null;
}

/** Prefere o horário estruturado (schedule) e, sem ele, lê o texto livre (hours). */
export function openStatus(hours: string | null, at: Date, structured?: unknown): OpenStatus {
  const schedule = fromWeeklySchedule(structured) ?? parseHours(hours);
  if (!schedule) return "desconhecido";
  return isOpenAt(schedule, at) ? "aberto" : "fechado";
}

export const OPEN_STATUS_TEXT: Record<OpenStatus, string> = {
  aberto: "Aberto agora",
  fechado: "Fechado agora",
  desconhecido: "Horário não informado",
};

/** Tipo de comércio comparável: sem acento, caixa e espaços extras. */
export const activityKey = (activity: string | null) => (activity ? normalize(activity).replace(/\s+/g, " ") : "");

export type ActivityOption = { value: string; label: string };

/** Tipos de comércio presentes na lista, um por tipo, em ordem alfabética. */
export function activityOptions(points: readonly SafePoint[]): ActivityOption[] {
  const byKey = new Map<string, string>();
  for (const p of points) {
    const key = activityKey(p.activity);
    if (key && !byKey.has(key)) {
      const label = p.activity!.trim();
      byKey.set(key, label.charAt(0).toLocaleUpperCase("pt-BR") + label.slice(1));
    }
  }
  return [...byKey].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label, "pt-BR"));
}

export type PointFilter = { activity: string | null; openNow: boolean };
export const NO_FILTER: PointFilter = { activity: null, openNow: false };

/** O ponto pode trazer o horário estruturado (schedule) quando a lista passar a carregá-lo. */
const structuredSchedule = (p: SafePoint): unknown => ("schedule" in p ? p.schedule : undefined);

export function filterPoints(points: readonly SafePoint[], filter: PointFilter, at: Date): SafePoint[] {
  return points.filter(
    (p) => (filter.activity === null || activityKey(p.activity) === filter.activity) && (!filter.openNow || openStatus(p.hours, at, structuredSchedule(p)) === "aberto"),
  );
}

export type ListedPoint = { point: SafePoint; distance: number | null };

/** Do mais perto ao mais longe; sem localização, em ordem alfabética. */
export function listByDistance(points: readonly SafePoint[], me: Coordinates | null): ListedPoint[] {
  const listed = points.map((point) => ({ point, distance: me ? distanceInMeters(me, point) : null }));
  return listed.sort((a, b) =>
    a.distance !== null && b.distance !== null ? a.distance - b.distance : a.point.name.localeCompare(b.point.name, "pt-BR"),
  );
}

/** Resumo para o leitor de tela: quantos pontos e em que ordem. */
export function listSummary(count: number, sortedByDistance: boolean, filtered: boolean): string {
  if (count === 0) return filtered ? "Nenhum ponto com esses filtros." : "Ainda não há pontos de acolhimento aprovados na região.";
  const n = count === 1 ? "1 ponto" : `${count} pontos`;
  return `${n}, ${sortedByDistance ? "do mais perto ao mais longe" : "em ordem alfabética"}.`;
}
