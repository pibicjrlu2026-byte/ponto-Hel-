import { Linking } from "react-native";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { ActionButton } from "@/shared/ui/ActionButton";
import { confirmDialog } from "@/shared/ui/confirm";
import { EMERGENCY_NUMBER } from "../emergencyNumber";

/** Abre o discador com o 190 depois de uma confirmação (issue #42). */
export function EmergencyButton() {
  const { trigger, isRunning } = useGuardedAction(async () => {
    const ok = await confirmDialog({
      title: `Ligar para o ${EMERGENCY_NUMBER}?`,
      message: "Você será levada ao discador com o número da Polícia Militar.",
      confirmLabel: "Ligar",
    });
    if (ok) await Linking.openURL(`tel:${EMERGENCY_NUMBER}`);
  });

  return (
    <ActionButton
      testID="emergency-button"
      label={`Emergência: ligar ${EMERGENCY_NUMBER}`}
      busyLabel="Abrindo…"
      busy={isRunning}
      variant="emergency"
      accessibilityHint={`Pede confirmação e abre o discador com o número ${EMERGENCY_NUMBER}`}
      onPress={() => void trigger()}
    />
  );
}
