import { EMERGENCY_NUMBER, WOMEN_HELPLINE } from "@/features/emergency/emergencyNumber";

const SHORTCUTS: readonly string[] = [EMERGENCY_NUMBER, WOMEN_HELPLINE];

/**
 * Da calculadora travada, "190" e "=" (ou "180" e "=") abre o discador com o
 * número, sem desbloquear o app e sem nada visível na calculadora (issue #145).
 * Os códigos têm pelo menos 4 teclas, então nunca se confundem com estes atalhos.
 */
export const dialShortcut = (typed: string): string | null => (SHORTCUTS.includes(typed) ? typed : null);
