import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { sensitiveAccess } from "@/features/disguise/domain/sensitiveAccess";
import { secureDisguiseCodeStore, type DisguiseCodeStore } from "@/features/disguise/data/disguiseCodeStore";
import { systemDialogs } from "@/shared/system/systemDialog";
import { secureAppModeStore, type AppModeStore } from "../data/appModeStore";
import { canResetMode, gateAfterModeChange, gateOnBackground, initialGate, locksOn, resolveMode, type AppMode, type Gate } from "../domain/appMode";

/**
 * Porta de entrada do app: tour no primeiro acesso; depois, para a usuária,
 * calculadora (ou criação do código); para o estabelecimento, o app direto.
 */
export function useAppGate(modes: AppModeStore = secureAppModeStore, disguise: DisguiseCodeStore = secureDisguiseCodeStore) {
  const [gate, setGate] = useState<Gate>("loading");
  const [mode, setModeState] = useState<AppMode | null>(null);
  const modeRef = useRef<AppMode | null>(null);

  const remember = (m: AppMode | null) => {
    modeRef.current = m;
    setModeState(m);
  };

  useEffect(() => {
    let alive = true;
    void Promise.all([modes.get().catch(() => null), disguise.isConfigured().catch(() => false)]).then(([stored, configured]) => {
      if (!alive) return;
      const m = resolveMode(stored, configured);
      remember(m);
      setGate(initialGate(m, configured));
    });
    const sub = AppState.addEventListener("change", (s) => {
      // Caixa de permissão aberta pelo próprio app não conta como sair do app (issue #158).
      if (locksOn(s) && !systemDialogs.isOpen()) {
        // Voltou o disfarce: contatos e alertas pedem o código de novo (issue #147).
        sensitiveAccess.reset();
        setGate((g) => gateOnBackground(g, modeRef.current));
      }
    });
    return () => {
      alive = false;
      sub.remove();
    };
  }, [modes, disguise]);

  const chooseMode = useCallback(
    async (m: AppMode) => {
      if (modeRef.current === m) return;
      remember(m);
      await modes.set(m).catch(() => undefined);
      const configured = await disguise.isConfigured().catch(() => false);
      setGate((g) => gateAfterModeChange(g, m, configured));
    },
    [modes, disguise],
  );

  const resetMode = useCallback(async () => {
    if (!canResetMode(modeRef.current)) return;
    await modes.clear().catch(() => undefined);
    remember(null);
    setGate("tour");
  }, [modes]);

  // Saída rápida e tempo sem uso (issues #140 e #141): mesma regra de ir para segundo plano.
  const lock = useCallback(() => {
    sensitiveAccess.reset();
    setGate((g) => gateOnBackground(g, modeRef.current));
  }, []);
  // Esqueceu o código (issue #144): o código antigo já foi apagado, cria outro.
  const restart = useCallback(() => setGate("setup"), []);

  return { gate, mode, open: useCallback(() => setGate("open"), []), chooseMode, resetMode, lock, restart };
}
