import { useCallback, useState, useSyncExternalStore } from "react";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { InstallHint } from "@/features/onboarding/components/InstallHint";
import { accountTourDoneStore, tipsCanOpen } from "@/features/onboarding/domain/tourTurn";
import { MapTour } from "./MapTour";

/** Dicas do mapa, uma por vez, depois do tour de boas-vindas da conta (AccountTour). */
export function MapTips() {
  const { user } = useAuth();
  const doneFor = useSyncExternalStore(accountTourDoneStore.subscribe, accountTourDoneStore.get, accountTourDoneStore.get);
  return tipsCanOpen(user?.uid ?? null, doneFor) ? <TipSequence /> : null;
}

/** Primeiro: pôr o app na tela inicial (só no navegador do celular); depois, o tour do mapa. */
function TipSequence() {
  const [installDone, setInstallDone] = useState(false);
  const onInstallDone = useCallback(() => setInstallDone(true), []);
  return (
    <>
      <InstallHint onDone={onInstallDone} />
      {installDone ? <MapTour /> : null}
    </>
  );
}
