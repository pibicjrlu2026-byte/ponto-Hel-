import { CODE_KEYS, CODE_MAX } from "./calculator";
import { disguiseCodeProblem } from "./validation";

/**
 * Passos para criar (ou trocar) o código do disfarce na própria calculadora:
 * [código atual] → digitar o novo e "=" → repetir e "=" → revisar e salvar.
 */
export type SetupStep = "current" | "create" | "confirm" | "review";
export type SetupState = { step: SetupStep; entry: string; first: string; error: string | null };
/** O que a tela precisa fazer depois da tecla (conferir o código atual é assíncrono). */
export type SetupEffect = { type: "checkCurrent"; code: string } | null;

export const startSetup = (changing: boolean): SetupState => ({ step: changing ? "current" : "create", entry: "", first: "", error: null });

export function setupKey(state: SetupState, key: string): [SetupState, SetupEffect] {
  if (state.step === "review") return [state, null];
  if (key === "C") return [{ ...state, entry: "", error: null }, null];
  if (CODE_KEYS.test(key)) {
    if (state.entry.length >= CODE_MAX) return [{ ...state, error: "Use no máximo 12 teclas." }, null];
    return [{ ...state, entry: state.entry + key, error: null }, null];
  }
  if (key !== "=") return [state, null];

  switch (state.step) {
    case "current":
      return state.entry ? [state, { type: "checkCurrent", code: state.entry }] : [state, null];
    case "create": {
      const problem = disguiseCodeProblem(state.entry);
      if (problem) return [{ ...state, error: problem }, null];
      return [{ step: "confirm", first: state.entry, entry: "", error: null }, null];
    }
    case "confirm":
      if (state.entry === state.first) return [{ ...state, step: "review", error: null }, null];
      return [{ step: "create", first: "", entry: "", error: "Os dois códigos ficaram diferentes. Digite o novo código de novo." }, null];
  }
}

/** Resultado da conferência do código atual (troca de código). */
export function currentChecked(state: SetupState, ok: boolean, waitMs: number): SetupState {
  if (ok) return { step: "create", entry: "", first: "", error: null };
  const error = waitMs > 0 ? `Muitas tentativas. Aguarde ${Math.ceil(waitMs / 1000)} s.` : "Código atual incorreto.";
  return { ...state, entry: "", error };
}

export const redoSetup = (): SetupState => startSetup(false);

/** Como mostrar o código para a pessoa conferir: "12 + 12 =" fica mais legível que "12+12". */
export function prettyCode(code: string): string {
  return code.replace(/([+\-×÷])/g, " $1 ").replace(/\s+/g, " ").trim();
}
