import { useRouter } from "expo-router";
import { useState } from "react";
import { ActionButton } from "@/shared/ui/ActionButton";
import { ErrorText, Field, Screen } from "@/shared/ui/Screen";
import { documentLabel, documentMaskLength } from "../domain/documentId";
import { useSignInForm } from "../hooks/useSignInForm";
import { LOGIN_DOCUMENTS } from "../domain/accountTypes";
import { ForgotPasswordForm } from "./ForgotPasswordForm";

/**
 * Entrar, só o essencial (issue #183), igual para usuária e estabelecimento:
 * documento, senha, Entrar e, como links, Esqueceu a senha? e Criar conta.
 */
export function SignInForm() {
  const router = useRouter();
  const f = useSignInForm();
  const [forgot, setForgot] = useState(false);

  if (forgot) {
    return (
      <Screen title="Esqueceu a senha?">
        <ForgotPasswordForm initialDocument={f.document} onBack={() => setForgot(false)} />
      </Screen>
    );
  }

  return (
    <Screen title="Entrar">
      <Field
        label={documentLabel(LOGIN_DOCUMENTS)}
        placeholder={documentLabel(LOGIN_DOCUMENTS)}
        testID="documento"
        value={f.document}
        onChangeText={f.setDocument}
        keyboardType="number-pad"
        autoCorrect={false}
        maxLength={documentMaskLength(LOGIN_DOCUMENTS)}
        autoComplete="off"
      />
      <Field label="Senha" testID="senha" value={f.password} onChangeText={f.setPassword} secureTextEntry autoComplete="current-password" />
      <ErrorText>{f.error}</ErrorText>
      <ActionButton testID="enviar" label="Entrar" busyLabel="Aguarde…" busy={f.submitting} variant="primary" pill onPress={() => void f.submit()} />
      <ActionButton testID="esqueci-senha" label="Esqueceu a senha?" variant="link" onPress={() => setForgot(true)} />
      <ActionButton testID="criar-conta" label="Criar conta" variant="link" onPress={() => router.push("/criar-conta")} />
    </Screen>
  );
}
