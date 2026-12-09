import { useState } from "react";
import { secureDisguiseCodeStore, safeCheck, SameCodeError, type DisguiseCodeStore } from "../data/disguiseCodeStore";
import { currentChecked, sameCodeFailed, saveFailed, setupKey, startSetup, type SetupPurpose, type SetupState } from "../domain/setupMachine";

/** Liga a máquina de estados do código ao armazenamento seguro. Salva assim que a repetição confere. */
export function useDisguiseSetup(changing: boolean, onDone: () => void, purpose: SetupPurpose = "main", store: DisguiseCodeStore = secureDisguiseCodeStore) {
  const [state, setState] = useState<SetupState>(() => startSetup(changing));
  const [checking, setChecking] = useState(false);

  async function onKey(key: string) {
    const [next, effect] = setupKey(state, key);
    setState(next);
    if (!effect) return;
    if (effect.type === "save") {
      try {
        await (purpose === "duress" ? store.saveDuress(effect.code) : store.save(effect.code));
        onDone();
      } catch (e) {
        setState(e instanceof SameCodeError ? sameCodeFailed(purpose) : saveFailed());
      }
      return;
    }
    setChecking(true);
    const r = await safeCheck(store, effect.code);
    setChecking(false);
    setState((s) => currentChecked(s, r.ok, r.ok ? 0 : r.waitMs));
  }

  return { state, busy: checking || state.step === "saving", onKey };
}
