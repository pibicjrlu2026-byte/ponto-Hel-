import { EMERGENCY_NUMBER } from "../emergencyNumber";
import { CallButton } from "./CallButton";

/** Abre o discador com o 190 depois de uma confirmação (issue #42). `short`: divide a linha com outro botão. */
export function EmergencyButton({ short = false }: { short?: boolean } = {}) {
  return (
    <CallButton
      testID="emergency-button"
      number={EMERGENCY_NUMBER}
      label={short ? `Ligar ${EMERGENCY_NUMBER}` : `Emergência: ligar ${EMERGENCY_NUMBER}`}
      message="Você será levada ao discador com o número da Polícia Militar."
      variant="emergency"
    />
  );
}
