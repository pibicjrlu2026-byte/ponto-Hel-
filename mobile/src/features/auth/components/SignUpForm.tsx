import { ChevronRight, Store, UserRound, type LucideIcon } from "lucide-react-native";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View, type TextInputProps } from "react-native";
import { InviteCodeField } from "@/features/invites/components/InviteCodeField";
import { useAndroidBack } from "@/shared/hooks/useAndroidBack";
import { ActionButton } from "@/shared/ui/ActionButton";
import { Checkbox } from "@/shared/ui/Checkbox";
import { Enter, webTransition } from "@/shared/ui/motion";
import { noSelect } from "@/shared/ui/noSelect";
import { OptionGroup } from "@/shared/ui/OptionGroup";
import { Body, ErrorText, Field, Screen } from "@/shared/ui/Screen";
import { TextLink } from "@/shared/ui/TextLink";
import { MIN_TOUCH, radius, spacing, usePalette } from "@/shared/ui/theme";
import { documentFieldLabel, SIGN_UP_CHOICES, type AccountType, type SignUpField, type SignUpForm as Form } from "../domain/accountTypes";
import { documentMaskLength } from "../domain/documentId";
import type { Role } from "../domain/types";
import { useSignUpForm } from "../hooks/useSignUpForm";

type TextField = Exclude<SignUpField, "accessCode">;
type FieldProps = Omit<TextInputProps, "accessibilityLabel"> & { label: string };

/** Cada campo do cadastro, montado a partir do tipo de conta (issue #187). */
function fieldProps(type: AccountType, field: TextField): FieldProps {
  switch (field) {
    case "name":
      return { label: type.nameLabel, autoComplete: "name" };
    case "document":
      return { label: documentFieldLabel(type), keyboardType: "number-pad", maxLength: documentMaskLength(type.documents), autoComplete: "off" };
    case "address":
      return { label: "Endereço do ponto", placeholder: "Rua, número e bairro", maxLength: 160, autoComplete: "street-address" };
    case "email":
      return { label: "E-mail", keyboardType: "email-address", autoCapitalize: "none", autoComplete: "email" };
    case "password":
      return { label: "Senha", placeholder: "8 ou mais, com letras e números", secureTextEntry: true, autoComplete: "new-password" };
  }
}

const ROLE_ICON: Record<Role, LucideIcon> = { company: Store, user: UserRound };

/** Primeiro passo: que conta criar. Tocar já leva aos dados. */
function TypeStep({ onChoose }: { onChoose: (role: Role) => void }) {
  const p = usePalette();
  return (
    <View style={styles.choices}>
      {SIGN_UP_CHOICES.map((c) => {
        const Icon = ROLE_ICON[c.role];
        return (
          <Pressable
            key={c.role}
            testID={`cadastro-tipo-${c.role}`}
            accessibilityRole="button"
            accessibilityLabel={`${c.title}. ${c.text}`}
            onPress={() => onChoose(c.role)}
            style={({ pressed }) => [styles.choice, noSelect, webTransition("transform, background-color", 140), { borderColor: p.border, backgroundColor: pressed ? p.primarySurface : p.elevated, transform: [{ scale: pressed ? 0.97 : 1 }] }]}
          >
            <View style={[styles.icon, { backgroundColor: p.primarySurface }]}><Icon size={26} color={p.primary} /></View>
            <View style={styles.copy}>
              <Text style={[styles.title, { color: p.text }]}>{c.title}</Text>
              <Text style={[styles.text, { color: p.muted }]}>{c.text}</Text>
            </View>
            <ChevronRight size={20} color={p.muted} />
          </Pressable>
        );
      })}
    </View>
  );
}

const YES_NO = [{ value: "nao", label: "Não" }, { value: "sim", label: "Sim" }] as const;

/** Um campo só: o servidor reconhece se o código é de pesquisadora ou da administração. */
function AccessCode({ form, update }: { form: Form; update: ReturnType<typeof useSignUpForm>["update"] }) {
  const p = usePalette();
  return (
    <View style={styles.code}>
      <Text style={[styles.question, { color: p.text }]}>Você recebeu um código de acesso?</Text>
      <OptionGroup testID="cadastro-tem-codigo" options={YES_NO} value={form.hasCode === null ? null : form.hasCode ? "sim" : "nao"} onChange={(v) => update("hasCode", v === "sim")} />
      {form.hasCode ? (
        <Enter style={styles.code}>
          <InviteCodeField testID="cadastro-accessCode" value={form.accessCode} onChangeText={(v) => update("accessCode", v)} />
          <Body muted>Vale para pesquisadora ou administração. O sistema reconhece qual é.</Body>
        </Enter>
      ) : null}
    </View>
  );
}

/** Criar conta em dois passos: o tipo e os dados. O código do disfarce só é criado depois, com a conta de usuária pronta. */
export function SignUpForm({ onDone }: { onDone?: () => void } = {}) {
  const p = usePalette();
  const router = useRouter();
  const f = useSignUpForm(undefined, onDone);
  const { form, type, update } = f;
  useAndroidBack(() => {
    if (!f.chosen) return false;
    f.changeType();
    return true;
  });
  const signIn = <ActionButton label="Já tenho conta" variant="link" onPress={() => router.replace("/entrar")} />;

  if (!f.chosen) {
    return (
      <Screen title="Criar conta">
        <Body muted>Que conta você quer criar?</Body>
        <TypeStep onChoose={f.chooseType} />
        {signIn}
      </Screen>
    );
  }
  return (
    <Screen title="Criar conta">
      <Enter key={type.role} from="right" style={styles.form}>
        <View style={styles.chosen}>
          <Text style={[styles.title, { color: p.text }]}>{type.label}</Text>
          <TextLink testID="cadastro-trocar-tipo" label="Trocar" onPress={f.changeType} />
        </View>
        {type.fields.map((field) =>
          field === "accessCode" ? (
            <AccessCode key={field} form={form} update={update} />
          ) : (
            <Field key={field} testID={`cadastro-${field}`} {...fieldProps(type, field)} value={form[field]} onChangeText={(v) => update(field, v)} />
          ),
        )}
        {type.requiresVerifiedEmail ? <Body muted>O ponto já fica cadastrado, e a equipe confere antes de mostrar no mapa. Vamos mandar um código para confirmar o e-mail.</Body> : null}
        <Body muted>{type.consentText}</Body>
        <Checkbox testID="cadastro-consent" label="Li e concordo com os termos" checked={form.consent} onChange={(v) => update("consent", v)} />
        <ErrorText>{f.error}</ErrorText>
        <ActionButton testID="enviar" label="Criar conta" busyLabel="Aguarde…" busy={f.submitting} variant="primary" pill onPress={() => void f.submit()} />
        {signIn}
      </Enter>
    </Screen>
  );
}

const styles = StyleSheet.create({
  choices: { gap: spacing.sm },
  choice: { flexDirection: "row", alignItems: "center", gap: spacing.md, borderWidth: 1, borderRadius: radius.lg, padding: spacing.md, minHeight: MIN_TOUCH + 24 },
  icon: { width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center" },
  copy: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontSize: 18, fontWeight: "800" },
  text: { fontSize: 15, lineHeight: 21 },
  form: { gap: spacing.md },
  chosen: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  code: { gap: spacing.xs },
  question: { fontSize: 14, fontWeight: "700" },
});
