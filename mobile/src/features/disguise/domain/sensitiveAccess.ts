/** Depois de confirmar o código, contatos e alertas abrem sem pedir de novo por 2 min. */
export const SENSITIVE_WINDOW_MS = 2 * 60_000;

/**
 * Confirmação do código para telas sensíveis (contatos e alertas, issue #147):
 * passar da calculadora não basta para ver quem são os contatos dela. Fica só
 * na memória e zera quando o app vai para o fundo (volta o disfarce).
 */
export function createSensitiveAccess(now: () => number = Date.now) {
  let confirmedAt: number | null = null;
  return {
    needsCode: () => confirmedAt === null || now() - confirmedAt >= SENSITIVE_WINDOW_MS,
    confirm: () => {
      confirmedAt = now();
    },
    reset: () => {
      confirmedAt = null;
    },
  };
}

export type SensitiveAccess = ReturnType<typeof createSensitiveAccess>;
export const sensitiveAccess = createSensitiveAccess();
