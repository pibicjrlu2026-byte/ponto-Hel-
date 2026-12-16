import type { Coordinates } from "@/shared/geo/geo";
import { hasValidName, onlyDigits } from "@/shared/validation/text";
import { isValidCnpj, maskCnpj } from "@/shared/format/cnpj";
import { isValidPhone, maskPhone } from "@/shared/format/phone";
import { HOURS_MAX_LENGTH, normalizeSchedule, parseSchedule, scheduleProblem, scheduleToHours, type WeeklySchedule } from "@/shared/schedule/weeklySchedule";
import type { PartnerPointStatus, PointDoc, PointStatus } from "@/features/points/domain/types";

export type PointForm = {
  name: string;
  activity: string;
  address: string;
  phone: string;
  employeeCountRange: "" | "1" | "2a5" | "6mais";
  /** Horário escolhido no seletor (issue #179). */
  schedule: WeeklySchedule;
  /** Horário em texto livre de cadastros antigos; vale enquanto o seletor estiver vazio. */
  legacyHours: string;
  cnpj: string;
};
/** Última decisão da equipe sobre o cadastro (issue #112). */
export type LastDecision = { status: "liberado" | "bloqueado"; reason: string | null };
export type MyPoint = Omit<PointDoc, "status" | "name" | "lat" | "lng" | "createdAt" | "cnpj"> & {
  status: PartnerPointStatus;
  name?: string;
  lat?: number;
  lng?: number;
  createdAt?: Date;
  schedule?: WeeklySchedule | null;
  cnpj: string | null;
  lastDecision?: LastDecision | null;
};
export type PointInput = {
  name: string;
  activity: string;
  address: string;
  phone: string;
  employeeCountRange: "1" | "2a5" | "6mais" | "";
  hours: string;
  schedule: WeeklySchedule | null;
  cnpj: string;
  lat: number;
  lng: number;
};
/** create: ponto novo; update: atualizar os dados de um ponto existente. */
export type SaveMode = "create" | "update";

/** Limites iguais aos de firebase/firestore.rules (points). */
export const FIELD_LIMITS = { name: 80, activity: 80, address: 160, phone: 20, hours: HOURS_MAX_LENGTH } as const;
const COORD_DECIMALS = 5;

export const STATUS_TEXT: Record<PointStatus, string> = {
  pending: "Em análise: ainda não aparece no mapa.",
  liberado: "Aprovado: aparece no mapa enquanto a formação estiver em dia.",
  bloqueado: "Fora do mapa. Corrija os dados do ponto e salve: a equipe analisa de novo.",
};
/** A situação que vale para quem usa o mapa: aprovado sem formação não aparece nem recebe alertas. */
export function pointSituation(status: PartnerPointStatus | null, training: string | null): { badge: string; live: boolean; text: string | null } {
  switch (status) {
    case "pending":
      return { badge: "Cadastro em análise", live: false, text: STATUS_TEXT.pending };
    case "bloqueado":
      return { badge: "Ponto bloqueado", live: false, text: STATUS_TEXT.bloqueado };
    case "liberado":
      if (training === "nao_iniciada") return { badge: "Falta a formação", live: false, text: "Cadastro aprovado. Para aparecer no mapa e receber pedidos, conclua a formação." };
      if (training === "vencida") return { badge: "Formação vencida", live: false, text: "O prazo da formação venceu e o ponto saiu do mapa. Conclua a versão nova para voltar." };
      return { badge: training ? "Ponto de Acolhimento ativo" : "Cadastro aprovado", live: true, text: null };
    default:
      return { badge: "Cadastro não enviado", live: false, text: DRAFT_STATUS_TEXT };
  }
}
export const DRAFT_STATUS_TEXT = "Cadastro não enviado. Complete os dados para enviar à equipe.";

/** Os dados do ponto podem ser corrigidos pela própria empresa; um CNPJ já cadastrado fica bloqueado. */
export const LOCKED_NOTE = "O nome vale para a conta, o início e o mapa. Depois de cadastrado, o CNPJ não muda. Se o ponto mudou de lugar, corrija o endereço e fale com a equipe do projeto: é ela que ajusta a posição no mapa.";

export function formFromPoint(point: MyPoint | null, fallbackName: string): PointForm {
  const schedule = parseSchedule(point?.schedule) ?? [];
  const phone = point?.phone ?? "";
  return {
    name: point?.status === "draft" ? fallbackName : point?.name ?? fallbackName,
    activity: point?.activity ?? "",
    address: point?.address ?? "",
    phone: isValidPhone(phone) ? maskPhone(phone) : phone,
    employeeCountRange: point?.employeeCountRange ?? "",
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

/** Como salvar, pelo estado do ponto no servidor (não pelo que a tela carregou antes). */
export function saveModeFor(existing: { status?: PointStatus } | null): SaveMode {
  if (!existing) return "create";
  if (!existing.status) return "create";
  return "update";
}

export const canEditPublicData = (_point: Pick<MyPoint, "status"> | null) => true;

const CNPJ_PROBLEM = "CNPJ inválido: confira os 14 números.";

function tooLong(label: string, value: string, max: number): string | null {
  return value.trim().length > max ? `${label}: use até ${max} caracteres.` : null;
}

/**
 * CNPJ é opcional: o estabelecimento pode ter se cadastrado com CPF (comércio
 * informal) e a equipe confere o ponto antes de liberar. Se vier, tem de ser válido.
 */
const cnpjProblem = (cnpj: string): string | null => (!onlyDigits(cnpj) || isValidCnpj(cnpj) ? null : CNPJ_PROBLEM);

/** Primeiro problema a corrigir, dizendo qual campo. */
export function pointFormProblem(form: PointForm, coords: Coordinates | null, editable = true): string | null {
  if (!editable) return onlyDigits(form.cnpj) ? cnpjProblem(form.cnpj) : "Informe o CNPJ para salvar.";
  if (!hasValidName(form.name)) return "Informe o nome do ponto de acolhimento.";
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
  if (!coords) return "Informe latitude e longitude manualmente ou use a localização do aparelho.";
  return null;
}

export function toPointInput(form: PointForm, coords: Coordinates): PointInput {
  const schedule = form.schedule.length ? normalizeSchedule(form.schedule) : null;
  return {
    name: form.name.trim(),
    activity: form.activity.trim(),
    address: form.address.trim(),
    phone: form.phone.trim() ? maskPhone(form.phone) : "",
    employeeCountRange: form.employeeCountRange,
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
