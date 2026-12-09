import { useState } from "react";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { ActionButton } from "@/shared/ui/ActionButton";
import { Body, ErrorText, Field } from "@/shared/ui/Screen";
import { CPF_MASK_LENGTH, formatCpf } from "../domain/cpf";
import { FORGOT_INTRO, resetCpfProblem, resetRequestedMessage, resetRequestError } from "../domain/passwordReset";
import { useAuth } from "../hooks/AuthProvider";

/** "Esqueceu a senha?" dentro da tela de entrar (issue #154). */
export function ForgotPasswordForm({ initialCpf, onBack }: { initialCpf: string; onBack: () => void }) {
  const { account } = useAuth();
  const [cpf, setCpf] = useState(initialCpf);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const send = useGuardedAction(async () => {
    const problem = resetCpfProblem(cpf);
    setError(problem);
    if (problem) return;
    try {
      await account.requestPasswordReset(cpf);
      setDone(true);
    } catch (e) {
      setError(resetRequestError(e));
    }
  });

  if (done) {
    return (
      <>
        <Body>{resetRequestedMessage()}</Body>
        <ActionButton testID="voltar-entrar" label="Voltar para entrar" variant="primary" onPress={onBack} />
      </>
    );
  }

  return (
    <>
      <Body muted>{FORGOT_INTRO}</Body>
      <Field
        label="CPF"
        testID="cpf-recuperar"
        value={cpf}
        onChangeText={(v) => setCpf(formatCpf(v))}
        keyboardType="number-pad"
        maxLength={CPF_MASK_LENGTH}
        placeholder="000.000.000-00"
        autoComplete="off"
      />
      <ErrorText>{error}</ErrorText>
      <ActionButton testID="enviar-link" label="Enviar link" busyLabel="Enviando…" busy={send.isRunning} variant="primary" onPress={() => void send.trigger()} />
      <ActionButton testID="voltar-entrar" label="Voltar para entrar" onPress={onBack} />
    </>
  );
}
