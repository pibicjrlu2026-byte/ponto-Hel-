import { useCallback, useState } from "react";
import { AfterAccountTour } from "@/features/onboarding/components/AfterAccountTour";
import { InstallHint } from "@/features/onboarding/components/InstallHint";
import { MapTour } from "./MapTour";

/** Dicas do mapa, uma por vez, depois do tour de boas-vindas da conta. */
export function MapTips() {
  return (
    <AfterAccountTour>
      <TipSequence />
    </AfterAccountTour>
  );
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
