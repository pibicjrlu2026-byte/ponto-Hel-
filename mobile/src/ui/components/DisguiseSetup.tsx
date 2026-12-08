import { useState } from "react";
import { setDisguisePin } from "@/data/disguise";
import { usePalette } from "@/ui/theme";
import { pinProblem } from "@/domain/validation";
import { useGuardedAction } from "@/ui/hooks/useGuardedAction";
import { ActionButton } from "./ActionButton";
import { EmergencyButton } from "./EmergencyButton";
import { Body, ErrorText, Field, Screen } from "./Screen";

/** Configuração obrigatória do disfarce no primeiro acesso (issue #57). */
export function DisguiseSetup({ onDone }: { onDone: () => void }) {
  const palette = usePalette();
  const [pin, setPin] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);

  const { trigger, isRunning } = useGuardedAction(async () => {
    const problem = pinProblem(pin);
    if (problem) return setError(problem);
    if (pin !== confirm) return setError("Os dois códigos não são iguais.");
    await setDisguisePin(pin);
    onDone();
  });

  return (
    <Screen title="Proteja o app">
      <Body>
        O Ponto Helô abre como uma calculadora. Para entrar, digite seu código secreto e toque em "=". Sem o código,
        ninguém consegue abrir o app.
      </Body>
      <Field label="Código secreto (4 a 8 números)" testID="pin" value={pin} onChangeText={setPin} keyboardType="number-pad" secureTextEntry maxLength={8} />
      <Field label="Repita o código" testID="pin-confirm" value={confirm} onChangeText={setConfirm} keyboardType="number-pad" secureTextEntry maxLength={8} />
      <ErrorText>{error}</ErrorText>
      <ActionButton label="Salvar código" busyLabel="Salvando…" busy={isRunning} background={palette.primary} color={palette.onPrimary} onPress={() => void trigger()} />
      <Body muted>Guarde esse código: ele não pode ser recuperado. Em perigo, você pode ligar para o 190 mesmo sem configurar.</Body>
      <EmergencyButton />
    </Screen>
  );
}
