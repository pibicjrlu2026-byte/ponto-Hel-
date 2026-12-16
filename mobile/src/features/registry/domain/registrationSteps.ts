import { ADHESION, SHOP_TYPES, STAFF, WOMEN_ON_STAFF } from "@/features/fieldwork/domain/visit";
import { emptyRegistration, STEP_PROBLEMS, type RegistrationForm } from "./registry";

/** Uma tela por assunto; a última é a conferência. */
export const STEPS = ["Identificação", "Endereço", "Contato", "Horário", "Equipe", "Revisão"] as const;
export const REVIEW_STEP = STEPS.length - 1;

/** O que falta nesta etapa para seguir, ou null. */
export const stepProblem = (form: RegistrationForm, step: number): string | null => STEP_PROBLEMS[step]?.(form) ?? null;
/** Primeira etapa com algo a corrigir; null se dá para enviar. */
export function firstPendingStep(form: RegistrationForm): number | null {
  const step = STEP_PROBLEMS.findIndex((problem) => problem(form) !== null);
  return step === -1 ? null : step;
}

/** O rascunho aceita campos vazios: escolha que ainda não foi feita vai como texto vazio. */
export type DraftForm = { [K in keyof RegistrationForm]: K extends "shopType" | "staff" | "womenOnStaff" ? string : RegistrationForm[K] };
export const toDraftForm = (f: RegistrationForm): DraftForm => ({ ...f, shopType: f.shopType ?? "", staff: f.staff ?? "", womenOnStaff: f.womenOnStaff ?? "" });

const known = <T extends string | number>(options: readonly { value: T }[], value: unknown): T | null => options.find((o) => o.value === value)?.value ?? null;
export function fromDraftForm(d: Partial<DraftForm>): RegistrationForm {
  return {
    ...emptyRegistration("", ""),
    ...d,
    schedule: Array.isArray(d.schedule) ? d.schedule : [],
    shopType: known(SHOP_TYPES, d.shopType),
    staff: known(STAFF, d.staff),
    womenOnStaff: known(WOMEN_ON_STAFF, d.womenOnStaff),
    adhesion: known(ADHESION, d.adhesion),
  };
}
