import { useState } from "react";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { ActionButton } from "@/shared/ui/ActionButton";
import { Body, ErrorText, Field } from "@/shared/ui/Screen";
import { LOGIN_DOCUMENTS } from "../domain/accountTypes";
import { documentLabel, documentMaskLength, formatDocument } from "../domain/documentId";
import { FORGOT_INTRO, resetDocumentProblem, resetRequestedMessage, resetRequestError } from "../domain/passwordReset";
import { useAuth } from "../hooks/AuthProvider";

/** "Esqueceu a senha?" dentro da tela de entrar (issues #154 e #181): CPF ou CNPJ. */
export function ForgotPasswordForm({ initialDocument, onBack }: { initialDocument: string; onBack: () => void }) {
  const { account } = useAuth();
  const [document, setDocument] = useState(initialDocument);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const send = useGuardedAction(async () => {
    const problem = resetDocumentProblem(document);
    setError(problem);
    if (problem) return;
    try {
      await account.requestPasswordReset(document);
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
        label={documentLabel(LOGIN_DOCUMENTS)}
        testID="documento-recuperar"
        value={document}
        onChangeText={(v) => setDocument(formatDocument(v, LOGIN_DOCUMENTS))}
        keyboardType="number-pad"
        maxLength={documentMaskLength(LOGIN_DOCUMENTS)}
        autoComplete="off"
      />
      <ErrorText>{error}</ErrorText>
      <ActionButton testID="enviar-link" label="Enviar link" busyLabel="Enviando…" busy={send.isRunning} variant="primary" onPress={() => void send.trigger()} />
      <ActionButton testID="voltar-entrar" label="Voltar para entrar" onPress={onBack} />
    </>
  );
}
