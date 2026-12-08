import { useState } from "react";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { secureDisguiseCodeStore, safeCheck, type DisguiseCodeStore } from "../data/disguiseCodeStore";
import { currentChecked, redoSetup, setupKey, startSetup, type SetupState } from "../domain/setupMachine";

/** Liga a máquina de estados do código ao armazenamento seguro. */
export function useDisguiseSetup(changing: boolean, onDone: () => void, store: DisguiseCodeStore = secureDisguiseCodeStore) {
  const [state, setState] = useState<SetupState>(() => startSetup(changing));
  const [checking, setChecking] = useState(false);

  async function onKey(key: string) {
    const [next, effect] = setupKey(state, key);
    setState(next);
    if (effect?.type !== "checkCurrent") return;
    setChecking(true);
    const r = await safeCheck(store, effect.code);
    setChecking(false);
    setState((s) => currentChecked(s, r.ok, r.ok ? 0 : r.waitMs));
  }

  const save = useGuardedAction(async () => {
    await store.save(state.first);
    onDone();
  });

  return { state, checking, onKey, save: save.trigger, saving: save.isRunning, redo: () => setState(redoSetup()) };
}
