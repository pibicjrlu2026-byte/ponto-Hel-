import { END_OF_DAY, isValidTime, timeToMinutes } from "@/shared/format/time";

/**
 * Horário de funcionamento estruturado (issue #179), gravado em points/{uid}.schedule
 * (espelha firebase/firestore.rules). Dias: 0 = domingo … 6 = sábado.
 * O texto em points/{uid}.hours é gerado daqui, para o mapa, o site e a API.
 */
export type ScheduleGroup = { days: number[]; open: string; close: string };
export type WeeklySchedule = ScheduleGroup[];

export const MAX_SCHEDULE_GROUPS = 7;
export const HOURS_MAX_LENGTH = 80;
const DAYS_IN_WEEK = 7;
const START_OF_DAY = "00:00";

/** Ordem dos dias na tela: segunda primeiro. */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;
export const DAY_SHORT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"] as const;
const DAY_NAME = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"] as const;

export const FULL_DAY = { open: START_OF_DAY, close: END_OF_DAY } as const;
export const is24h = (g: Pick<ScheduleGroup, "open" | "close">) => g.open === START_OF_DAY && g.close === END_OF_DAY;

export const newGroup = (days: number[] = []): ScheduleGroup => ({ days, open: "08:00", close: "18:00" });

const weekPosition = (day: number) => WEEK_ORDER.indexOf(day as (typeof WEEK_ORDER)[number]);
const sortDays = (days: readonly number[]) => [...new Set(days)].sort((a, b) => weekPosition(a) - weekPosition(b));

/** Dias seguidos (na ordem seg…dom) viram faixas: [seg, ter, qua] → [[seg, qua]]. */
function dayRuns(days: readonly number[]): [number, number][] {
  const runs: [number, number][] = [];
  for (const d of sortDays(days)) {
    const last = runs[runs.length - 1];
    if (last && weekPosition(d) === weekPosition(last[1]) + 1) last[1] = d;
    else runs.push([d, d]);
  }
  return runs;
}

function daysText(days: readonly number[]): string {
  if (new Set(days).size === DAYS_IN_WEEK) return "Todos os dias";
  const parts = dayRuns(days).map(([a, b]) =>
    a === b ? DAY_SHORT[a]! : weekPosition(b) === weekPosition(a) + 1 ? `${DAY_SHORT[a]}, ${DAY_SHORT[b]}` : `${DAY_SHORT[a]} a ${DAY_SHORT[b]}`,
  );
  return parts.length > 1 ? `${parts.slice(0, -1).join(", ")} e ${parts[parts.length - 1]}` : parts[0] ?? "";
}

/** "08:00" → "8h"; "08:30" → "8h30". */
function timeText(value: string): string {
  const [h, m] = value.split(":");
  return `${Number(h)}h${m === "00" ? "" : m}`;
}

const groupText = (g: ScheduleGroup) => `${daysText(g.days)} ${is24h(g) ? "24 horas" : `${timeText(g.open)} às ${timeText(g.close)}`}`;

/** Texto legível e que o mapa entende: "Seg a Sex 8h às 18h; Sáb 8h às 12h". */
export function scheduleToHours(schedule: WeeklySchedule): string {
  return schedule.map(groupText).join("; ");
}

/** Leitura para quem usa leitor de tela: "segunda a sexta, das 8h às 18h". */
export function groupAccessibleText(g: ScheduleGroup): string {
  const days = dayRuns(g.days)
    .map(([a, b]) => (a === b ? DAY_NAME[a] : `${DAY_NAME[a]} a ${DAY_NAME[b]}`))
    .join(", ");
  return `${days}, ${is24h(g) ? "24 horas" : `das ${timeText(g.open)} às ${timeText(g.close)}`}`;
}

/**
 * Dia com dois períodos que se cruzam, ou null. Dois períodos separados no mesmo
 * dia valem (fecha para o almoço: 8h às 12h e 14h às 17h30).
 */
function overlappingDay(schedule: WeeklySchedule): number | null {
  for (const day of WEEK_ORDER) {
    const ranges = scheduleRanges(schedule.filter((g) => g.days.includes(day)))
      .map((r) => ({ start: r.start, end: r.end > r.start ? r.end : timeToMinutes(END_OF_DAY) }))
      .sort((a, b) => a.start - b.start);
    if (ranges.some((r, i) => i > 0 && r.start < ranges[i - 1]!.end)) return day;
  }
  return null;
}

/** Problema a corrigir antes de salvar, ou null. */
export function scheduleProblem(schedule: WeeklySchedule): string | null {
  if (schedule.length > MAX_SCHEDULE_GROUPS) return `Use no máximo ${MAX_SCHEDULE_GROUPS} horários.`;
  for (const g of schedule) {
    if (!g.days.length) return "Horário: escolha pelo menos um dia.";
    if (!isValidTime(g.open)) return `Horário: confira a hora de abrir (${DAY_SHORT[sortDays(g.days)[0]!]}). Use 00:00 a 23:59.`;
    if (!isValidTime(g.close, true)) return `Horário: confira a hora de fechar (${DAY_SHORT[sortDays(g.days)[0]!]}). Use 00:00 a 24:00.`;
    if (g.open === g.close) return "Horário: abrir e fechar não podem ser a mesma hora. Para o dia todo, marque 24 horas.";
  }
  const clash = overlappingDay(schedule);
  if (clash !== null) return `Horário: ${DAY_SHORT[clash]} tem dois horários ao mesmo tempo.`;
  if (scheduleToHours(normalizeSchedule(schedule)).length > HOURS_MAX_LENGTH) return "Horário longo demais: junte os dias com o mesmo horário.";
  return null;
}

/** Junta grupos com o mesmo horário e ordena os dias (seg…dom); tira grupos sem dia. */
export function normalizeSchedule(schedule: WeeklySchedule): WeeklySchedule {
  const byTime = new Map<string, ScheduleGroup>();
  for (const g of schedule) {
    if (!g.days.length) continue;
    const key = `${g.open}-${g.close}`;
    const found = byTime.get(key);
    if (found) found.days = sortDays([...found.days, ...g.days]);
    else byTime.set(key, { days: sortDays(g.days), open: g.open, close: g.close });
  }
  return [...byTime.values()].sort((a, b) => weekPosition(a.days[0]!) - weekPosition(b.days[0]!));
}

/** Lê o campo schedule do Firestore; null quando ausente ou fora do formato. */
export function parseSchedule(value: unknown): WeeklySchedule | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_SCHEDULE_GROUPS) return null;
  const groups: WeeklySchedule = [];
  for (const item of value) {
    if (!item || typeof item !== "object") return null;
    const { days, open, close } = item as Record<string, unknown>;
    if (!Array.isArray(days) || !days.length || !days.every((d) => Number.isInteger(d) && d >= 0 && d < DAYS_IN_WEEK)) return null;
    if (typeof open !== "string" || typeof close !== "string" || !isValidTime(open) || !isValidTime(close, true)) return null;
    groups.push({ days: days as number[], open, close });
  }
  return groups;
}

/** Faixas em minutos para saber se está aberto; fim menor que o início passa da meia-noite. */
export function scheduleRanges(schedule: WeeklySchedule): { days: number[]; start: number; end: number }[] {
  return schedule.map((g) => ({ days: g.days, start: timeToMinutes(g.open), end: timeToMinutes(g.close) }));
}
