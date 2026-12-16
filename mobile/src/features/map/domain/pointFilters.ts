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

/*
 * Grupos numerados, não nomeados: no Hermes (Android) o match não traz
 * `groups` e a lista de pontos fechava o app ao ler o horário.
 * Ordem: 1 todos os dias · 2 faixa de dias (3 de, 4 até) · 5 horário
 * (6 h1, 7 m1, 8 h2, 9 m2) · 10 24 horas · 11 um dia.
 */
const day = () => `(dom(?:ingo)?|seg(?:unda)?|ter(?:ca)?|qua(?:rta)?|qui(?:nta)?|sex(?:ta)?|sab(?:ado)?)(?:[- ]?feira)?(?![a-z])\\.?`;
const time = () => `(\\d{1,2})(?:(?::|h)(\\d{2}))?\\s*(?:h(?:rs?)?)?`;
const UNTIL = "\\s*(?:-|–|a|as|ate)\\s*";
const TOKEN = new RegExp(
  [
    "(todos os dias|todo dia|diariamente)",
    `(\\b${day()}${UNTIL}${day()})`,
    `(\\b${time()}${UNTIL}${time()})`,
    "(\\b24\\s*(?:h|horas)\\b)",
    `\\b${day()}`,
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

  const source = normalize(text);
  const token = new RegExp(TOKEN.source, "g");
  for (let m = token.exec(source); m !== null; m = token.exec(source)) {
    if (m[1]) addDays(ALL_DAYS);
    else if (m[2]) addDays(dayRange(dayOf(m[3]!), dayOf(m[4]!)));
    else if (m[5]) {
      const start = toMinutes(m[6]!, m[7]);
      const end = toMinutes(m[8]!, m[9]);
      if (!validTime(start) || !validTime(end)) return null;
      addRange([start, end]);
    } else if (m[10]) addRange([0, MINUTES_PER_DAY]);
    else if (m[11]) addDays([dayOf(m[11])]);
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

/**
 * Para onde o alerta vai e a rota leva quando ela não escolheu ponto: o mais
 * perto entre os abertos agora; sem nenhum aberto, o mais perto sem horário
 * informado; por último, o mais perto de todos.
 */
export function nearestOpenPoint(me: Coordinates, points: readonly SafePoint[], at: Date): { item: SafePoint; distance: number } | null {
  const byStatus = (status: OpenStatus) => points.filter((p) => openStatus(p.hours, at, p.schedule) === status);
  for (const group of [byStatus("aberto"), byStatus("desconhecido"), points]) {
    let best: { item: SafePoint; distance: number } | null = null;
    for (const item of group) {
      const distance = distanceInMeters(me, item);
      if (!best || distance < best.distance) best = { item, distance };
    }
    if (best) return best;
  }
  return null;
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

/** Tipos escolhidos (nenhum = todos) e só os abertos agora. */
export type PointFilter = { activities: readonly string[]; openNow: boolean };
export const NO_FILTER: PointFilter = { activities: [], openNow: false };
/** "Todos" só fica marcado sem nenhum outro filtro. */
export const isFiltered = (f: PointFilter): boolean => f.activities.length > 0 || f.openNow;

/** Marca ou desmarca um tipo; com todos os tipos marcados, volta a ser "Todos". */
export function toggleActivity(f: PointFilter, activity: string, all: readonly string[]): PointFilter {
  const next = f.activities.includes(activity) ? f.activities.filter((a) => a !== activity) : [...f.activities, activity];
  return { ...f, activities: all.every((a) => next.includes(a)) ? [] : next };
}

export function filterPoints(points: readonly SafePoint[], filter: PointFilter, at: Date): SafePoint[] {
  return points.filter(
    (p) => (filter.activities.length === 0 || filter.activities.includes(activityKey(p.activity))) && (!filter.openNow || openStatus(p.hours, at, p.schedule) === "aberto"),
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
