import { Linking } from "react-native";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { ActionButton, type ButtonVariant } from "@/shared/ui/ActionButton";
import { confirmDialog } from "@/shared/ui/confirm";

type Props = {
  number: string;
  label: string;
  /** Texto do diálogo de confirmação: diz para onde a ligação vai. */
  message: string;
  variant?: ButtonVariant;
  testID?: string;
};

/** Abre o discador com o número depois de uma confirmação, para não ligar por um toque sem querer. */
export function CallButton({ number, label, message, variant = "secondary", testID }: Props) {
  const { trigger, isRunning } = useGuardedAction(async () => {
    const ok = await confirmDialog({ title: `Ligar para o ${number}?`, message, confirmLabel: "Ligar" });
    if (ok) await Linking.openURL(`tel:${number}`).catch(() => undefined);
  });

  return (
    <ActionButton
      testID={testID}
      label={label}
      busyLabel="Abrindo…"
      busy={isRunning}
      variant={variant}
      accessibilityHint={`Pede confirmação e abre o discador com o número ${number}`}
      onPress={() => void trigger()}
    />
  );
}
