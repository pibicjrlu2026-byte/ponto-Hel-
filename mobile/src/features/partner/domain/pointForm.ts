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
export type LastDecision = { status: "liberado" | "bloqueado"; reason: string | null; /** Recusou uma edição; o ponto continua aprovado. */ editRejected?: boolean };
export type MyPoint = Omit<PointDoc, "status" | "name" | "lat" | "lng" | "createdAt" | "cnpj"> & {
  status: PartnerPointStatus;
  name?: string;
  lat?: number;
  lng?: number;
  createdAt?: Date;
  schedule?: WeeklySchedule | null;
  cnpj: string | null;
  lastDecision?: LastDecision | null;
  /** O que o ponto pediu para mudar e a equipe ainda não revisou; o mapa segue com os outros campos. */
  pendingEdit?: Partial<Omit<PointInput, "cnpj" | "employeeCountRange"> & { employeeCountRange: "1" | "2a5" | "6mais" | null }> | null;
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
  /** null: não marcada. O servidor mantém a que já existe ou usa o endereço. */
  lat: number | null;
  lng: number | null;
};
/** O que o servidor fez com os dados (backend accreditation/ports.ts). */
export type SaveOutcome = "created" | "updated" | "resubmitted" | "review" | "unchanged";
export const SAVE_TEXT: Record<SaveOutcome, string> = {
  created: "Cadastro enviado. A equipe confere antes de mostrar no mapa.",
  updated: "Dados atualizados com sucesso.",
  resubmitted: "Dados corrigidos e reenviados. A equipe vai analisar de novo.",
  review: "Edição enviada para revisão. O mapa continua com os dados de antes até a equipe aprovar.",
  unchanged: "Dados salvos. Nada mudou no mapa.",
};

/** Limites iguais aos de firebase/firestore.rules (points). */
export const FIELD_LIMITS = { name: 80, activity: 80, address: 160, phone: 20, hours: HOURS_MAX_LENGTH } as const;

export const STATUS_TEXT: Record<PointStatus, string> = {
  pending: "Em análise: ainda não aparece no mapa.",
  liberado: "Aprovado: aparece no mapa enquanto a formação estiver em dia.",
  bloqueado: "Fora do mapa. Corrija os dados do ponto e salve: a equipe analisa de novo.",
};
/** A situação que vale para quem usa o mapa: aprovado sem formação não aparece nem recebe alertas. */
export function pointSituation(status: PartnerPointStatus | null, training: string | null, located = true): { badge: string; live: boolean; text: string | null } {
  switch (status) {
    case "bloqueado":
      return { badge: "Ponto bloqueado", live: false, text: STATUS_TEXT.bloqueado };
    case "liberado":
      if (training === "nao_iniciada") return { badge: "Falta a formação", live: false, text: "Cadastro aprovado. Para aparecer no mapa e receber pedidos, conclua a formação." };
      if (!located) return { badge: "Falta a localização", live: false, text: "Cadastro aprovado. Para aparecer no mapa, confira o endereço ou marque a localização em Dados do ponto." };
      if (training === "atualizacao_pendente") return { badge: "Ativo · formação pendente", live: true, text: null };
      if (training === "vencida") return { badge: "Formação vencida", live: false, text: "O prazo da formação venceu e o ponto saiu do mapa. Conclua a formação para voltar." };
      return { badge: training ? "Ponto de Acolhimento ativo" : "Cadastro aprovado", live: true, text: null };
    default:
      return { badge: "Cadastro em análise", live: false, text: STATUS_TEXT.pending };
  }
}
/** O cadastro já foi recebido; dá para completar a qualquer momento. */
export const missingData = (p: Pick<MyPoint, "address" | "phone" | "hours"> | null): string[] => [[p?.address, "endereço"], [p?.phone, "telefone"], [p?.hours, "horário"]].flatMap(([value, label]) => (value ? [] : [label as string]));

/** Os dados do ponto podem ser corrigidos pela própria empresa; um CNPJ já cadastrado fica bloqueado. */
export const LOCKED_NOTE = "O nome vale para a conta, o início e o mapa. Depois de cadastrado, o CNPJ não muda. Se o ponto mudou de lugar, corrija o endereço e a localização.";
export const REVIEW_NOTE = "Seu ponto já foi aprovado: o que você mudar passa pela equipe antes de ir para o mapa.";
export const EDIT_PENDING_TEXT = "Edição em revisão. O mapa continua com os dados de antes até a equipe aprovar.";

/** O formulário mostra o que foi pedido, e não o que está no mapa, para dar para corrigir o pedido. */
export const withPendingEdit = (point: MyPoint | null): MyPoint | null => (point?.pendingEdit ? ({ ...point, ...point.pendingEdit } as MyPoint) : point);

export function formFromPoint(saved: MyPoint | null, fallbackName: string): PointForm {
  const point = withPendingEdit(saved);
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

/** Motivo da recusa: do ponto, enquanto ele segue bloqueado, ou da última edição, até pedir outra. */
export function decisionNote(point: MyPoint | null): string | null {
  const d = point?.lastDecision;
  if (point?.status === "liberado" && d?.editRejected && !point.pendingEdit) return `A equipe não aprovou a sua última edição, e o mapa não mudou.${d.reason ? ` Motivo: ${d.reason}` : ""}`;
  if (!point || !d || d.status !== point.status || d.status !== "bloqueado") return null;
  return d.reason ? `Motivo: ${d.reason}` : null;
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
export function pointFormProblem(form: PointForm, editable = true): string | null {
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
  return cnpjProblem(form.cnpj);
}

export function toPointInput(form: PointForm, coords: Coordinates | null): PointInput {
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
    lat: coords?.latitude ?? null,
    lng: coords?.longitude ?? null,
  };
}

export function describeLocation(coords: Coordinates | null): string {
  return coords ? "Localização marcada." : "Localização não marcada. É opcional: sem ela, a posição no mapa vem do endereço.";
}
