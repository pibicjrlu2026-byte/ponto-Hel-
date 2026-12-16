import type { PointStatus } from "@/features/points/domain/types";
import { ACCREDITATION_CRITERIA, type CriterionId } from "./criteria";
import { currentTerritory } from "@/shared/config/territory";

export type Decision = Extract<PointStatus, "liberado" | "bloqueado">;
export const REASON_MAX_LENGTH = 500;

/** Registro em points/{uid}/decisions, como o app mostra. */
export type DecisionRecord = {
  status: Decision;
  previousStatus: PointStatus;
  criteria: string[];
  reason: string | null;
  adminName: string | null;
  at: Date | null;
  /** Decisão sobre uma edição de ponto já aprovado. */
  edit?: "approved" | "rejected" | null;
};

export const STATUS_LABEL: Record<PointStatus, string> = { pending: "Pendentes", liberado: "Liberados", bloqueado: "Bloqueados" };

/** Mesma regra da API, para avisar antes de enviar. */
export function decisionProblem(status: Decision, criteria: CriterionId[], reason: string): string | null {
  if (status === "liberado" && !ACCREDITATION_CRITERIA.every((c) => criteria.includes(c.id))) return "Para aprovar, marque todos os critérios.";
  if (status === "bloqueado" && !reason.trim()) return "Para bloquear, escreva o motivo. O ponto vai ver.";
  if (reason.trim().length > REASON_MAX_LENGTH) return `O motivo pode ter até ${REASON_MAX_LENGTH} letras.`;
  return null;
}

export const toggleCriterion = (list: CriterionId[], id: CriterionId) => (list.includes(id) ? list.filter((c) => c !== id) : [...list, id]);

const DATE_TIME = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: currentTerritory().timeZone });

/** "Liberado por Carla em 08/12/2026, 09:00". */
export function describeDecision(d: DecisionRecord): string {
  const verb = d.edit ? (d.edit === "approved" ? "Edição aprovada" : "Edição recusada") : d.status === "liberado" ? "Liberado" : "Bloqueado";
  const who = d.adminName ? ` por ${d.adminName}` : "";
  const when = d.at ? ` em ${DATE_TIME.format(d.at)}` : "";
  return `${verb}${who}${when}`;
}
