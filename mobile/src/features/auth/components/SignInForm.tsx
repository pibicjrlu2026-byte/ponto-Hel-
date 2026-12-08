import { ActionButton } from "@/shared/ui/ActionButton";
import { OptionGroup } from "@/shared/ui/OptionGroup";
import { Body, ErrorText, Field, Screen } from "@/shared/ui/Screen";
import { CPF_MASK_LENGTH } from "../domain/cpf";
import { ROLE_LABELS, type Role } from "../domain/types";
import { useSignInForm } from "../hooks/useSignInForm";

const ROLE_OPTIONS = (Object.keys(ROLE_LABELS) as Role[]).map((value) => ({ value, label: ROLE_LABELS[value] }));

const CONSENT_TEXT =
  "O Ponto Helô guarda seu nome e um resumo do CPF para o login. Quando você pede ajuda, sua localização vai só para quem recebe o alerta. " +
  "Você pode excluir a conta quando quiser, em Minha conta.";

/** Um só login para usuárias e estabelecimentos; o papel só é escolhido ao criar a conta (issue #56). */
export function SignInForm() {
  const { form, update, toggleMode, error, submit, submitting } = useSignInForm();
  const signup = form.mode === "signup";

  return (
    <Screen title={signup ? "Criar conta" : "Entrar"}>
      {signup && (
        <>
          <Body muted>Você é:</Body>
          <OptionGroup options={ROLE_OPTIONS} value={form.role} onChange={(r) => update("role", r)} />
          <Field
            label={form.role === "user" ? "Nome" : "Nome do estabelecimento"}
            value={form.name}
            onChangeText={(v) => update("name", v)}
            autoComplete="name"
          />
        </>
      )}
      <Field
        label="CPF"
        testID="cpf"
        value={form.cpf}
        onChangeText={(v) => update("cpf", v)}
        keyboardType="number-pad"
        maxLength={CPF_MASK_LENGTH}
        placeholder="000.000.000-00"
        autoComplete="off"
      />
      <Field
        label="Senha"
        testID="senha"
        value={form.password}
        onChangeText={(v) => update("password", v)}
        secureTextEntry
        autoComplete={signup ? "new-password" : "current-password"}
      />
      {signup && (
        <>
          <Body muted>{CONSENT_TEXT}</Body>
          <ActionButton
            label="Li e concordo"
            accessibilityRole="checkbox"
            accessibilityState={{ checked: form.consent }}
            selected={form.consent}
            onPress={() => update("consent", !form.consent)}
          />
        </>
      )}
      <ErrorText>{error}</ErrorText>
      {!signup && <Body muted>Esqueceu a senha? Peça à equipe do projeto para redefinir.</Body>}
      <ActionButton
        testID="enviar"
        label={signup ? "Criar conta" : "Entrar"}
        busyLabel="Aguarde…"
        busy={submitting}
        variant="primary"
        onPress={() => void submit()}
      />
      <ActionButton label={signup ? "Já tenho conta" : "Não tenho conta"} onPress={toggleMode} />
    </Screen>
  );
}
