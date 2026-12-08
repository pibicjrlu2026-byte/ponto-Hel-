import type { Coordinates } from "@/shared/geo/geo";
import { hasValidName, onlyDigits } from "@/shared/validation/text";
import type { PointDoc, PointStatus } from "@/features/points/domain/types";
import { isValidCnpj } from "./cnpj";

export type PointForm = { name: string; activity: string; address: string; phone: string; hours: string; cnpj: string };
/** Última decisão da equipe sobre o cadastro (issue #112). */
export type LastDecision = { status: "liberado" | "bloqueado"; reason: string | null };
export type MyPoint = PointDoc & { cnpj: string | null; lastDecision?: LastDecision | null };
export type PointInput = Omit<PointForm, "cnpj"> & { cnpj: string; lat: number; lng: number };

export const HOURS_MAX_LENGTH = 80;
const COORD_DECIMALS = 5;

export const STATUS_TEXT: Record<PointStatus, string> = {
  pending: "Em análise: ainda não aparece no mapa.",
  liberado: "Aprovado: aparece no mapa como Ponto de Acolhimento.",
  bloqueado: "Bloqueado. Fale com a equipe do projeto.",
};

export function formFromPoint(point: MyPoint | null, fallbackName: string): PointForm {
  return {
    name: point?.name ?? fallbackName,
    activity: point?.activity ?? "",
    address: point?.address ?? "",
    phone: point?.phone ?? "",
    hours: point?.hours ?? "",
    cnpj: point?.cnpj ?? "",
  };
}

/** Motivo da recusa, só enquanto o ponto segue bloqueado por essa decisão. */
export function decisionNote(point: MyPoint | null): string | null {
  const d = point?.lastDecision;
  if (!point || !d || d.status !== point.status || d.status !== "bloqueado") return null;
  return d.reason ? `Motivo: ${d.reason}` : null;
}

/** Depois de aprovado, só a equipe muda os dados públicos do ponto. */
export const canEditPublicData = (point: MyPoint | null) => !point || point.status === "pending";

export function pointFormProblem(form: PointForm, coords: Coordinates | null): string | null {
  if (!hasValidName(form.name)) return "Informe o nome.";
  if (!isValidCnpj(form.cnpj)) return "CNPJ inválido.";
  if (!coords) return "Marque a localização (esteja no estabelecimento).";
  return null;
}

export function toPointInput(form: PointForm, coords: Coordinates): PointInput {
  return { ...form, cnpj: onlyDigits(form.cnpj), lat: coords.latitude, lng: coords.longitude };
}

export function describeLocation(coords: Coordinates | null): string {
  if (!coords) return "Localização ainda não marcada.";
  return `Localização marcada (${coords.latitude.toFixed(COORD_DECIMALS)}, ${coords.longitude.toFixed(COORD_DECIMALS)}).`;
}
