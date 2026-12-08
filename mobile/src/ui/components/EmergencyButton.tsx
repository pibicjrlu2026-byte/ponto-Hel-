import { Alert, Linking } from "react-native";
import { useGuardedAction } from "@/ui/hooks/useGuardedAction";
import { usePalette } from "@/ui/theme";
import { ActionButton } from "./ActionButton";

function confirmCall(): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(
      "Ligar para o 190?",
      "Você será levada ao discador com o número da Polícia Militar.",
      [
        { text: "Cancelar", style: "cancel", onPress: () => resolve(false) },
        { text: "Ligar", style: "destructive", onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}

/**
 * Abre o discador com o 190 depois de uma confirmação (issue #42).
 * Os alertas para parceiros e contatos de confiança entram depois das correções no back-end.
 */
export function EmergencyButton() {
  const palette = usePalette();
  const { trigger, isRunning } = useGuardedAction(async () => {
    if (await confirmCall()) await Linking.openURL("tel:190");
  });

  return (
    <ActionButton
      label="Emergência: ligar 190"
      busyLabel="Abrindo…"
      busy={isRunning}
      background={palette.emergency}
      color={palette.onEmergency}
      accessibilityHint="Pede confirmação e abre o discador com o número 190"
      onPress={() => void trigger()}
    />
  );
}
