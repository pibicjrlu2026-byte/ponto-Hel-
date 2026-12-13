import { useRouter } from "expo-router";
import type { TextInputProps } from "react-native";
import { ActionButton } from "@/shared/ui/ActionButton";
import { Checkbox } from "@/shared/ui/Checkbox";
import { OptionGroup } from "@/shared/ui/OptionGroup";
import { Body, ErrorText, Field, Screen } from "@/shared/ui/Screen";
import { SIGN_UP_LABELS, documentFieldLabel, type AccountType, type SignUpField, type SignUpForm as Form } from "../domain/accountTypes";
import { documentMaskLength } from "../domain/documentId";
import { useSignUpForm } from "../hooks/useSignUpForm";

type FieldProps = Omit<TextInputProps, "accessibilityLabel"> & { label: string };

/** Cada campo do cadastro, montado a partir do tipo de conta (issue #187). */
function fieldProps(type: AccountType, field: SignUpField): FieldProps {
  switch (field) {
    case "name":
      return { label: type.nameLabel, autoComplete: "name" };
    case "document":
      return { label: documentFieldLabel(type), keyboardType: "number-pad", maxLength: documentMaskLength(type.documents), autoComplete: "off" };
    case "email":
      return { label: "E-mail", keyboardType: "email-address", autoCapitalize: "none", autoComplete: "email" };
    case "researcherCode":
      return { label: "Código de pesquisadora (opcional)", autoCapitalize: "characters", autoCorrect: false, maxLength: 40 };
    case "adminInviteCode":
      return { label: "Convite de administração (opcional)", autoCapitalize: "characters", autoCorrect: false, maxLength: 40 };
    case "password":
      return { label: "Senha", placeholder: "8 ou mais, com letras e números", secureTextEntry: true, autoComplete: "new-password" };
  }
}

const FIELD_KEYS: Record<SignUpField, keyof Form> = { name: "name", document: "document", email: "email", researcherCode: "researcherCode", adminInviteCode: "adminInviteCode", password: "password" };

/**
 * Criar conta, em tela própria (issue #183). O tipo de conta já foi escolhido no
 * primeiro acesso ("Quem usa este celular?"), então a tela não pergunta de novo;
 * só aparece a escolha se o celular ainda não tem modo.
 */
export function SignUpForm() {
  const router = useRouter();
  const f = useSignUpForm();
  const { form, type, update, error, submit, submitting } = f;

  return (
    <Screen title="Criar conta">
      <Body muted>Você é:</Body>
      <OptionGroup testID="cadastro-perfil" options={f.profiles.map((p) => ({ value: p, label: SIGN_UP_LABELS[p] }))} value={f.profile} onChange={f.chooseProfile} />
      {type.fields.map((field) => (
        <Field
          key={`${type.role}-${field}`}
          testID={`cadastro-${field}`}
          {...fieldProps(type, field)}
          value={String(form[FIELD_KEYS[field]])}
          onChangeText={(v) => update(FIELD_KEYS[field], v)}
        />
      ))}
      {type.role === "user" ? <Body muted>Com um código válido da equipe, sua conta já começa como pesquisadora. O código é de uso único e tem validade de sete dias.</Body> : null}
      {type.role === "user" ? <Body muted>Se recebeu um convite de administração, informe o código aqui. Ele é individual, vinculado ao seu CPF e válido por 24 horas. Você cria sua própria senha.</Body> : null}
      {type.requiresVerifiedEmail ? <Body muted>Vamos mandar um código para confirmar o e-mail.</Body> : null}
      <Body muted>{type.consentText}</Body>
      <Checkbox testID="cadastro-consent" label="Li e concordo com os termos" checked={form.consent} onChange={(v) => update("consent", v)} />
      <ErrorText>{error}</ErrorText>
      <ActionButton testID="enviar" label="Criar conta" busyLabel="Aguarde…" busy={submitting} variant="primary" pill onPress={() => void submit()} />
      <ActionButton label="Já tenho conta" variant="link" onPress={() => (router.canGoBack() ? router.back() : router.replace("/entrar"))} />
    </Screen>
  );
}
