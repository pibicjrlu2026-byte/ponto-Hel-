import type { CodeCheck, DisguiseCodeStore } from "./codeStore";
import { CODE_MIN } from "./disguiseCode";
import type { SetupPurpose } from "./setupMachine";
import type { SensitiveAccess } from "./sensitiveAccess";

/** Primeira entrada depois de criar ou trocar o código (issue #180): ela digita o código uma 3ª vez. */
export const FIRST_UNLOCK_HINT = "Digite seu código e = para entrar";

/** Dica da calculadora que protege contatos e alertas (issue #147). */
export const SENSITIVE_HINT = "Digite o código e = para abrir.";

const WRONG: CodeCheck = { ok: false, waitMs: 0 };

/**
 * Regras de trancar e destrancar o disfarce, num só lugar (issue #180):
 * - tentativa: só conta o que tem o tamanho de um código; o resto é conta comum;
 * - espera depois de erros seguidos e código de coação ficam no armazenamento
 *   (o de coação nunca abre o app, nem conta como erro);
 * - acertar o código na calculadora vale como confirmação recente, então
 *   contatos e alertas não pedem o código de novo logo em seguida;
 * - trancar (segundo plano, saída rápida, tempo sem uso) zera a confirmação.
 * Falha ao ler o armazenamento conta como código errado, sem revelar nada.
 */
export function createLockService(store: DisguiseCodeStore, access: SensitiveAccess) {
  const check = (code: string): Promise<CodeCheck> => store.check(code).catch(() => WRONG);

  return {
    /** Tem código salvo? Em erro, `fallback` (a porta do app e a tela sensível decidem diferente). */
    isConfigured: (fallback: boolean): Promise<boolean> => store.isConfigured().catch(() => fallback),

    /** O que foi digitado antes do "=" na calculadora pode ser o código? */
    isAttempt: (typed: string): boolean => typed.length >= CODE_MIN,

    /** Destrancar pela calculadora: acertar abre o app e confirma o código para as telas sensíveis. */
    async unlock(typed: string): Promise<CodeCheck> {
      if (typed.length < CODE_MIN) return WRONG;
      const result = await check(typed);
      if (result.ok) access.confirm();
      return result;
    },

    /** Confere o código atual antes de trocar um código (não destranca nada). */
    checkCurrent: check,

    /** Salva o código novo. O principal não destranca: ela entra digitando-o na calculadora. */
    save: (code: string, purpose: SetupPurpose): Promise<void> => (purpose === "duress" ? store.saveDuress(code) : store.save(code)),

    /** Contatos e alertas precisam do código de novo? (janela de 2 min, issue #147) */
    needsConfirmation: (): boolean => access.needsCode(),

    /** Voltou o disfarce: a confirmação recente deixa de valer. */
    lock: (): void => access.reset(),

    hasDuress: (): Promise<boolean> => store.hasDuress().catch(() => false),
    clearDuress: (): Promise<void> => store.clearDuress(),

    /** Esqueceu o código (issue #144): apaga tudo para criar outro. */
    async reset(): Promise<void> {
      access.reset();
      await store.reset();
    },
  };
}

export type LockService = ReturnType<typeof createLockService>;
