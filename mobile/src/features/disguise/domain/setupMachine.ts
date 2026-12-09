import { CODE_KEYS, CODE_MAX, disguiseCodeProblem, TOO_LONG_MESSAGE } from "./disguiseCode";

/**
 * Máquina de estados para criar (ou trocar) o código do disfarce na própria
 * calculadora: [código atual] → digitar o novo e "=" → repetir e "=" → salva sozinho.
 */
export type SetupStep = "current" | "create" | "confirm" | "saving";
/** Código principal (abre o app) ou de coação (abre só a calculadora comum, issue #141). */
export type SetupPurpose = "main" | "duress";
export type SetupState = { step: SetupStep; entry: string; first: string; error: string | null };
/** O que a tela precisa fazer depois da tecla (conferir o código atual é assíncrono). */
export type SetupEffect = { type: "checkCurrent"; code: string } | { type: "save"; code: string } | null;

const MS_PER_SECOND = 1000;

export const startSetup = (changing: boolean): SetupState => ({ step: changing ? "current" : "create", entry: "", first: "", error: null });

function submitEntry(state: SetupState): [SetupState, SetupEffect] {
  switch (state.step) {
    case "current":
      return state.entry ? [state, { type: "checkCurrent", code: state.entry }] : [state, null];
    case "create": {
      const problem = disguiseCodeProblem(state.entry);
      if (problem) return [{ ...state, error: problem }, null];
      return [{ step: "confirm", first: state.entry, entry: "", error: null }, null];
    }
    case "confirm":
      if (state.entry === state.first) return [{ ...state, step: "saving", error: null }, { type: "save", code: state.first }];
      return [{ step: "create", first: "", entry: "", error: "Os códigos não batem. Crie de novo." }, null];
    case "saving":
      return [state, null];
  }
}

export function setupKey(state: SetupState, key: string): [SetupState, SetupEffect] {
  if (state.step === "saving") return [state, null];
  if (key === "C") return [{ ...state, entry: "", error: null }, null];
  if (CODE_KEYS.test(key)) {
    if (state.entry.length >= CODE_MAX) return [{ ...state, error: TOO_LONG_MESSAGE }, null];
    return [{ ...state, entry: state.entry + key, error: null }, null];
  }
  return key === "=" ? submitEntry(state) : [state, null];
}

/** Resultado da conferência do código atual (troca de código). */
export function currentChecked(state: SetupState, ok: boolean, waitMs: number): SetupState {
  if (ok) return startSetup(false);
  const error = waitMs > 0 ? `Muitas tentativas. Aguarde ${Math.ceil(waitMs / MS_PER_SECOND)} s.` : "Código atual incorreto.";
  return { ...state, entry: "", error };
}

/** Não deu para salvar: volta para criar, com a mensagem. */
export const saveFailed = (): SetupState => ({ ...startSetup(false), error: "Não foi possível salvar. Tente de novo." });

const SAME_CODE: Record<SetupPurpose, string> = {
  main: "Esse é o código de coação. Escolha outro.",
  duress: "Esse é o código que abre o app. Escolha outro.",
};

/** O código novo é igual ao outro código (principal × coação): volta para criar. */
export const sameCodeFailed = (purpose: SetupPurpose): SetupState => ({ ...startSetup(false), error: SAME_CODE[purpose] });
