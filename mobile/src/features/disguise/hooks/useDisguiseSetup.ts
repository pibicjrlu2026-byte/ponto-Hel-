import { useState } from "react";
import { SameCodeError } from "../domain/codeStore";
import type { LockService } from "../domain/lockService";
import { currentChecked, sameCodeFailed, saveFailed, setupKey, startSetup, type SetupPurpose, type SetupState } from "../domain/setupMachine";
import { useLockService } from "./LockServiceContext";

/**
 * Liga a máquina de estados do código ao LockService. Salva assim que a
 * repetição confere; salvar não destranca (issue #180): quem chama decide
 * levar à calculadora para ela entrar com o código.
 */
export function useDisguiseSetup(changing: boolean, onDone: () => void, purpose: SetupPurpose = "main", lock?: LockService) {
  const fromContext = useLockService();
  const service = lock ?? fromContext;
  const [state, setState] = useState<SetupState>(() => startSetup(changing));
  const [checking, setChecking] = useState(false);

  async function onKey(key: string) {
    const [next, effect] = setupKey(state, key);
    setState(next);
    if (!effect) return;
    if (effect.type === "save") {
      try {
        await service.save(effect.code, purpose);
        onDone();
      } catch (e) {
        setState(e instanceof SameCodeError ? sameCodeFailed(purpose) : saveFailed());
      }
      return;
    }
    setChecking(true);
    const r = await service.checkCurrent(effect.code);
    setChecking(false);
    setState((s) => currentChecked(s, r.ok, r.ok ? 0 : r.waitMs));
  }

  return { state, busy: checking || state.step === "saving", onKey };
}
