import type { Coordinates } from "@/shared/geo/geo";
import { hasValidName, onlyDigits } from "@/shared/validation/text";
import { isValidCnpj, maskCnpj } from "@/shared/format/cnpj";
import { isValidPhone, maskPhone } from "@/shared/format/phone";
import { HOURS_MAX_LENGTH, normalizeSchedule, parseSchedule, scheduleProblem, scheduleToHours, type WeeklySchedule } from "@/shared/schedule/weeklySchedule";
import type { PointDoc, PointStatus } from "@/features/points/domain/types";

export type PointForm = {
  name: string;
  activity: string;
  address: string;
  phone: string;
  /** Horário escolhido no seletor (issue #179). */
  schedule: WeeklySchedule;
  /** Horário em texto livre de cadastros antigos; vale enquanto o seletor estiver vazio. */
  legacyHours: string;
  cnpj: string;
};
/** Última decisão da equipe sobre o cadastro (issue #112). */
export type LastDecision = { status: "liberado" | "bloqueado"; reason: string | null };
export type MyPoint = PointDoc & { schedule?: WeeklySchedule | null; cnpj: string | null; lastDecision?: LastDecision | null };
export type PointInput = {
  name: string;
  activity: string;
  address: string;
  phone: string;
  hours: string;
  schedule: WeeklySchedule | null;
  cnpj: string;
  lat: number;
  lng: number;
};
/** create: ponto novo; update: ponto pendente; cnpjOnly: ponto já analisado (só o CNPJ muda pelo app). */
export type SaveMode = "create" | "update" | "cnpjOnly";

/** Limites iguais aos de firebase/firestore.rules (points). */
export const FIELD_LIMITS = { name: 80, activity: 80, address: 160, phone: 20, hours: HOURS_MAX_LENGTH } as const;
const COORD_DECIMALS = 5;

export const STATUS_TEXT: Record<PointStatus, string> = {
  pending: "Em análise: ainda não aparece no mapa.",
  liberado: "Aprovado: aparece no mapa como Ponto de Acolhimento.",
  bloqueado: "Bloqueado. Fale com a equipe do projeto.",
};

/** Depois da análise, nome, endereço, telefone, horário e local só mudam com a equipe (regras: update só enquanto pending). */
export const LOCKED_NOTE = "Para mudar nome, atividade, endereço, telefone, horário ou localização, fale com a equipe do projeto. O CNPJ você mesma atualiza aqui.";

export function formFromPoint(point: MyPoint | null, fallbackName: string): PointForm {
  const schedule = parseSchedule(point?.schedule) ?? [];
  const phone = point?.phone ?? "";
  return {
    name: point?.name ?? fallbackName,
    activity: point?.activity ?? "",
    address: point?.address ?? "",
    phone: isValidPhone(phone) ? maskPhone(phone) : phone,
    schedule,
    legacyHours: schedule.length ? "" : (point?.hours ?? ""),
    cnpj: point?.cnpj ? maskCnpj(point.cnpj) : "",
  };
}

/** Motivo da recusa, só enquanto o ponto segue bloqueado por essa decisão. */
export function decisionNote(point: MyPoint | null): string | null {
  const d = point?.lastDecision;
  if (!point || !d || d.status !== point.status || d.status !== "bloqueado") return null;
  return d.reason ? `Motivo: ${d.reason}` : null;
}

/** Depois de aprovado, só a equipe muda os dados públicos do ponto. */
export const canEditPublicData = (point: Pick<MyPoint, "status"> | null) => !point || point.status === "pending";

/** Como salvar, pelo estado do ponto no servidor (não pelo que a tela carregou antes). */
export function saveModeFor(existing: Pick<PointDoc, "status"> | null): SaveMode {
  if (!existing) return "create";
  return existing.status === "pending" ? "update" : "cnpjOnly";
}

const CNPJ_PROBLEM = "CNPJ inválido: confira os 14 números.";

function tooLong(label: string, value: string, max: number): string | null {
  return value.trim().length > max ? `${label}: use até ${max} caracteres.` : null;
}

/**
 * CNPJ é opcional: o estabelecimento pode ter se cadastrado com CPF (comércio
 * informal) e a equipe confere o ponto antes de liberar. Se vier, tem de ser válido.
 */
const cnpjProblem = (cnpj: string): string | null => (!onlyDigits(cnpj) || isValidCnpj(cnpj) ? null : CNPJ_PROBLEM);

/** Primeiro problema a corrigir, dizendo qual campo. Com os dados públicos travados, só confere o CNPJ. */
export function pointFormProblem(form: PointForm, coords: Coordinates | null, editable = true): string | null {
  if (!editable) return onlyDigits(form.cnpj) ? cnpjProblem(form.cnpj) : "Informe o CNPJ para salvar.";
  if (!hasValidName(form.name)) return "Informe o nome do estabelecimento.";
  const long =
    tooLong("Nome", form.name, FIELD_LIMITS.name) ??
    tooLong("Atividade", form.activity, FIELD_LIMITS.activity) ??
    tooLong("Endereço", form.address, FIELD_LIMITS.address);
  if (long) return long;
  if (form.phone.trim() && !isValidPhone(form.phone)) return "Telefone incompleto: use DDD + número, como (82) 3333-4444 ou (82) 99999-8888.";
  const hours = scheduleProblem(form.schedule);
  if (hours) return hours;
  if (!form.schedule.length && form.legacyHours.trim().length > FIELD_LIMITS.hours) return "Horário longo demais: escolha os dias no seletor.";
  const cnpj = cnpjProblem(form.cnpj);
  if (cnpj) return cnpj;
  if (!coords) return "Falta marcar a localização: toque em Usar minha localização atual, estando no estabelecimento.";
  return null;
}

export function toPointInput(form: PointForm, coords: Coordinates): PointInput {
  const schedule = form.schedule.length ? normalizeSchedule(form.schedule) : null;
  return {
    name: form.name.trim(),
    activity: form.activity.trim(),
    address: form.address.trim(),
    phone: form.phone.trim() ? maskPhone(form.phone) : "",
    hours: schedule ? scheduleToHours(schedule) : form.legacyHours.trim(),
    schedule,
    cnpj: onlyDigits(form.cnpj),
    lat: coords.latitude,
    lng: coords.longitude,
  };
}

export function describeLocation(coords: Coordinates | null): string {
  if (!coords) return "Localização ainda não marcada.";
  return `Localização marcada (${coords.latitude.toFixed(COORD_DECIMALS)}, ${coords.longitude.toFixed(COORD_DECIMALS)}).`;
}
