import { Redirect } from "expo-router";
import { useState } from "react";
import { passwordProblem } from "@/features/auth/domain/password";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { startPartner } from "@/features/partner/data/firstAccess";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { ActionButton } from "@/shared/ui/ActionButton";
import { ConfirmModal } from "@/shared/ui/ConfirmModal";
import { SkeletonList } from "@/shared/ui/LoadingState";
import { Body, Card, ErrorText, Field, Screen, SectionTitle } from "@/shared/ui/Screen";
import { showToast } from "@/shared/ui/toast";
import { accountActionError, DELETE_CONFIRM, passwordChangeError, passwordChangeProblem } from "../domain/accountMessages";
import { useAccountActions } from "../hooks/useAccountActions";
import { MenuDisclosure, MenuRow, MenuSection } from "./MenuRow";
import { RecoveryEmailSection } from "./RecoveryEmailSection";

/** Nome da conta pessoal (o do ponto fica em "Dados do ponto"); o documento é só leitura (o servidor guarda apenas um resumo dele). */
function NameForm() {
  const { account, profile, reload } = useAuth();
  const [name, setName] = useState(profile?.name ?? "");
  const [error, setError] = useState<string | null>(null);
  const changed = name.trim() !== (profile?.name ?? "").trim();
  const save = useGuardedAction(async () => {
    if (!name.trim()) return setError("Informe o nome.");
    setError(null);
    try {
      await account.updateName(name.trim());
      await reload();
      showToast("Nome atualizado.");
    } catch (e) {
      setError(accountActionError(e));
    }
  });
  return (
    <Card raised>
      <Field testID="conta-nome" label="Nome" value={name} onChangeText={setName} maxLength={80} autoComplete="name" />
      <Field testID="conta-documento" label="CPF" value="Protegido" editable={false} />
      <Body muted>O documento não pode ser trocado. Guardamos só um resumo dele, sem os números.</Body>
      <ErrorText>{error}</ErrorText>
      <ActionButton testID="conta-salvar" label="Salvar nome" variant="primary" disabled={!changed} busy={save.isRunning} busyLabel="Salvando…" onPress={() => void save.trigger()} />
    </Card>
  );
}

function PasswordForm() {
  const { account, user, profile } = useAuth();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [repeat, setRepeat] = useState("");
  const [error, setError] = useState<string | null>(null);
  const save = useGuardedAction(async () => {
    const problem = passwordChangeProblem(current, next, repeat, passwordProblem);
    setError(problem);
    if (problem) return;
    try {
      await account.changePassword(current, next);
      // A senha provisória da equipe deixa de valer: some a recomendação de trocar.
      if (user && profile?.role === "company") void startPartner(user.uid, { passwordChanged: true }).catch(() => undefined);
      setNext("");
      setRepeat("");
      showToast("Senha trocada. Os outros aparelhos vão pedir a senha nova.");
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
      <ActionButton testID="senha-salvar" label="Trocar senha" variant="primary" busy={save.isRunning} busyLabel="Conferindo…" onPress={() => void save.trigger()} />
    </>
  );
}

/** Senha, e-mail e encerramento: igual para todos os perfis. */
export function AccountAccess() {
  const { profile } = useAuth();
  const actions = useAccountActions();
  const [removing, setRemoving] = useState(false);
  if (!profile) return null;
  return (
    <>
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
    </>
  );
}

/** Dados da conta pessoal. No ponto de acolhimento, tudo fica em "Dados do ponto". */
export function AccountDataScreen() {
  const { user, profile, profileChecked } = useAuth();
  if (profile?.role === "company") return <Redirect href="/estabelecimento" />;
  return (
    <Screen title="Dados da conta">
      {profile ? (
        <>
          <NameForm />
          <AccountAccess />
        </>
      ) : user && !profileChecked ? (
        <SkeletonList rows={2} />
      ) : (
        <Body muted>{user ? "Não deu para carregar seus dados. Confira a internet e abra de novo." : "Entre na sua conta para ver os dados."}</Body>
      )}
    </Screen>
  );
}
