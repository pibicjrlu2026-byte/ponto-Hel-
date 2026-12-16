import { useState } from "react";
import { passwordProblem } from "@/features/auth/domain/password";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { ActionButton } from "@/shared/ui/ActionButton";
import { ConfirmModal } from "@/shared/ui/ConfirmModal";
import { Body, Card, ErrorText, Field, Screen, SectionTitle } from "@/shared/ui/Screen";
import { accountActionError, DELETE_CONFIRM, passwordChangeError, passwordChangeProblem } from "../domain/accountMessages";
import { useAccountActions } from "../hooks/useAccountActions";
import { MenuDisclosure, MenuRow, MenuSection } from "./MenuRow";
import { RecoveryEmailSection } from "./RecoveryEmailSection";

/** Nome editável; o documento é só leitura (o servidor guarda apenas um resumo dele). */
function NameForm() {
  const { account, profile, reload } = useAuth();
  const company = profile?.role === "company";
  const [name, setName] = useState(profile?.name ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const changed = name.trim() !== (profile?.name ?? "").trim();
  const save = useGuardedAction(async () => {
    if (!name.trim()) return setError("Informe o nome.");
    setError(null);
    try {
      await account.updateName(name.trim());
      await reload();
      setSaved(true);
    } catch (e) {
      setError(accountActionError(e));
    }
  });
  return (
    <Card raised>
      <Field testID="conta-nome" label={company ? "Nome do ponto de acolhimento" : "Nome"} value={name} onChangeText={(v) => { setSaved(false); setName(v); }} maxLength={80} autoComplete="name" />
      <Field testID="conta-documento" label={company ? "CNPJ ou CPF" : "CPF"} value="Protegido" editable={false} />
      <Body muted>O documento não pode ser trocado. Guardamos só um resumo dele, sem os números.</Body>
      <ErrorText>{error}</ErrorText>
      {saved && !changed ? <Body>Nome atualizado.</Body> : null}
      <ActionButton testID="conta-salvar" label="Salvar nome" variant="primary" disabled={!changed} busy={save.isRunning} busyLabel="Salvando…" onPress={() => void save.trigger()} />
    </Card>
  );
}

function PasswordForm() {
  const { account } = useAuth();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [repeat, setRepeat] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const save = useGuardedAction(async () => {
    const problem = passwordChangeProblem(current, next, repeat, passwordProblem);
    setDone(false);
    setError(problem);
    if (problem) return;
    try {
      await account.changePassword(current, next);
      setNext("");
      setRepeat("");
      setDone(true);
    } catch (e) {
      setError(passwordChangeError(e));
    } finally {
      setCurrent("");
    }
  });
  return (
    <>
      <Field testID="senha-atual" label="Senha atual" value={current} onChangeText={setCurrent} secureTextEntry autoComplete="current-password" />
      <Field testID="senha-nova" label="Senha nova" value={next} onChangeText={setNext} secureTextEntry autoComplete="new-password" />
      <Field testID="senha-repetir" label="Repita a senha nova" value={repeat} onChangeText={setRepeat} secureTextEntry autoComplete="new-password" />
      <ErrorText>{error}</ErrorText>
      {done ? <Body>Senha trocada. Os outros aparelhos vão pedir a senha nova.</Body> : null}
      <ActionButton testID="senha-salvar" label="Trocar senha" variant="primary" busy={save.isRunning} busyLabel="Conferindo…" onPress={() => void save.trigger()} />
    </>
  );
}

/** Dados da conta, igual para todos os perfis. */
export function AccountDataScreen() {
  const { profile } = useAuth();
  const actions = useAccountActions();
  const [removing, setRemoving] = useState(false);
  if (!profile) return <Screen title="Dados da conta"><Body muted>Entre na sua conta para ver os dados.</Body></Screen>;
  return (
    <Screen title="Dados da conta">
      <NameForm />
      <SectionTitle>Acesso</SectionTitle>
      <Card raised>
        <MenuDisclosure icon="key" label="Trocar senha" testID="conta-senha"><PasswordForm /></MenuDisclosure>
        <MenuDisclosure icon="email" label={profile.role === "company" ? "E-mail do ponto" : "E-mail de recuperação"} testID="menu-emailRecuperacao"><RecoveryEmailSection /></MenuDisclosure>
      </Card>
      <ErrorText>{actions.error}</ErrorText>
      <MenuSection title="Encerrar conta">
        <MenuRow icon="delete" label="Excluir minha conta" hint="Apaga a conta e os dados ligados a ela" testID="menu-excluir" danger busy={actions.remove.isRunning} onPress={() => setRemoving(true)} />
      </MenuSection>
      <ConfirmModal
        testID="confirm-excluir"
        visible={removing}
        tone="danger"
        title={DELETE_CONFIRM.title}
        message={DELETE_CONFIRM.message}
        confirmLabel={DELETE_CONFIRM.confirmLabel}
        busy={actions.remove.isRunning}
        busyLabel="Excluindo…"
        onConfirm={() => void actions.remove.trigger().finally(() => setRemoving(false))}
        onCancel={() => setRemoving(false)}
      />
    </Screen>
  );
}
