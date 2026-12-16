import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { defaultLockService } from "@/features/disguise/data/defaultLockService";
import type { LockService } from "@/features/disguise/domain/lockService";
import { systemDialogs } from "@/shared/system/systemDialog";
import { syncLauncherName } from "../data/launcherName";
import { secureAppModeStore, type AppModeStore } from "../data/appModeStore";
import { gateAfterModeChange, gateAfterNewCode, gateOnBackground, initialGate, locksOn, resolveMode, type AppMode, type Gate } from "../domain/appMode";

/**
 * Porta de entrada do app: para a usuária, calculadora (ou criação do código);
 * sem conta e para o estabelecimento, o app direto.
 * `firstUnlock`: código recém-criado ou trocado; a calculadora mostra a dica
 * de entrar até ela acertar o código (issue #180).
 */
export function useAppGate(modes: AppModeStore = secureAppModeStore, lock: LockService = defaultLockService) {
  const [gate, setGate] = useState<Gate>("loading");
  const [mode, setModeState] = useState<AppMode | null>(null);
  const [firstUnlock, setFirstUnlock] = useState(false);
  const modeRef = useRef<AppMode | null>(null);

  const remember = (m: AppMode | null) => {
    modeRef.current = m;
    setModeState(m);
  };

  useEffect(() => {
    let alive = true;
    void Promise.all([modes.get().catch(() => null), lock.isConfigured(false)]).then(([stored, configured]) => {
      if (!alive) return;
      const m = resolveMode(stored, configured);
      remember(m);
      setGate(initialGate(m, configured));
    });
    const sub = AppState.addEventListener("change", (s) => {
      // Caixa de permissão aberta pelo próprio app não conta como sair do app (issue #158).
      if (locksOn(s) && !systemDialogs.isOpen()) {
        // Voltou o disfarce: contatos e alertas pedem o código de novo (issue #147).
        lock.lock();
        setGate((g) => gateOnBackground(g, modeRef.current));
      }
    });
    return () => {
      alive = false;
      sub.remove();
    };
  }, [modes, lock]);

  // Nome e ícone na lista de apps seguem o modo (issue #139). Antes de ler o modo, não mexe.
  const loaded = gate !== "loading";
  useEffect(() => {
    if (loaded) void syncLauncherName(mode);
  }, [loaded, mode]);

  const chooseMode = useCallback(
    async (m: AppMode) => {
      if (modeRef.current === m) return;
      remember(m);
      await modes.set(m).catch(() => undefined);
      const configured = await lock.isConfigured(false);
      setGate((g) => gateAfterModeChange(g, m, configured));
    },
    [modes, lock],
  );

  // Saída rápida e tempo sem uso (issues #140 e #141): mesma regra de ir para segundo plano.
  const lockApp = useCallback(() => {
    lock.lock();
    setGate((g) => gateOnBackground(g, modeRef.current));
  }, [lock]);
  // Esqueceu o código (issue #144): o código antigo já foi apagado, cria outro.
  const restart = useCallback(() => setGate("setup"), []);
  // Código criado (primeiro acesso, recomeço) ou trocado em Minha conta (issue #180).
  const codeSaved = useCallback(() => {
    lock.lock();
    setFirstUnlock(true);
    setGate(gateAfterNewCode(modeRef.current));
  }, [lock]);
  const open = useCallback(() => {
    setFirstUnlock(false);
    setGate("open");
  }, []);

  return { gate, mode, firstUnlock, open, chooseMode, lock: lockApp, restart, codeSaved };
}
