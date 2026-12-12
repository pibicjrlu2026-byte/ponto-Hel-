import { ADMIN_LOGIN_MAX_LENGTH } from "../domain/adminLogin";
import { useRouter } from "expo-router";
import { useState, type ReactNode } from "react";
import type { Edge } from "react-native-safe-area-context";
import { ActionButton } from "@/shared/ui/ActionButton";
import { ErrorText, Field, Screen } from "@/shared/ui/Screen";
import { documentLabel, documentMaskLength } from "../domain/documentId";
import { useSignInForm } from "../hooks/useSignInForm";
import { OptionGroup } from "@/shared/ui/OptionGroup";
import { Body } from "@/shared/ui/Screen";
import { ForgotPasswordForm } from "./ForgotPasswordForm";

type Props = {
  /** Na tela inicial do estabelecimento a tela não tem cabeçalho: respeita o topo. */
  edges?: Edge[];
  /** Ação extra no fim (no início do estabelecimento: trocar quem usa o celular). */
  footer?: ReactNode;
};

/**
 * Entrar, só o essencial (issue #183), igual para usuária e estabelecimento:
 * documento, senha, Entrar e, como links, Esqueceu a senha? e Criar conta.
 */
export function SignInForm({ edges, footer }: Props = {}) {
  const router = useRouter();
  const f = useSignInForm();
  const [forgot, setForgot] = useState(false);

  if (forgot) {
    return (
      <Screen title="Esqueceu a senha?" edges={edges}>
        <ForgotPasswordForm initialDocument={f.document} onBack={() => setForgot(false)} />
      </Screen>
    );
  }

  return (
    <Screen title="Entrar" edges={edges}>
      <Body>Quem vai entrar?</Body>
      <OptionGroup
        testID="entrar-como"
        options={[
          { value: "user", label: "Usuária" },
          { value: "company", label: "Estabelecimento" },
          { value: "team", label: "Equipe do projeto" },
        ]}
        value={f.profile}
        onChange={f.setProfile}
      />
      <Field
        label={f.profile === "team" ? "CPF (ou login da administração)" : documentLabel(f.documents)}
        placeholder={documentLabel(f.documents)}
        testID="documento"
        value={f.document}
        onChangeText={f.setDocument}
        keyboardType={f.profile === "team" ? "default" : "number-pad"}
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={f.profile === "team" ? ADMIN_LOGIN_MAX_LENGTH : documentMaskLength(f.documents)}
        autoComplete="off"
      />
      <Field label="Senha" testID="senha" value={f.password} onChangeText={f.setPassword} secureTextEntry autoComplete="current-password" />
      <ErrorText>{f.error}</ErrorText>
      <ActionButton testID="enviar" label="Entrar" busyLabel="Aguarde…" busy={f.submitting} variant="primary" pill onPress={() => void f.submit()} />
      <ActionButton testID="esqueci-senha" label="Esqueceu a senha?" variant="link" onPress={() => setForgot(true)} />
      <ActionButton testID="criar-conta" label="Criar conta" variant="link" onPress={() => router.push("/criar-conta")} />
      {footer}
    </Screen>
  );
}
