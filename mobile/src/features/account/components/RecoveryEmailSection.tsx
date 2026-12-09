import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { ActionButton } from "@/shared/ui/ActionButton";
import { Body, ErrorText, Field } from "@/shared/ui/Screen";
import { RECOVERY_EXPLAIN, recoveryActionError, recoveryFormProblem, recoveryStatusText } from "../domain/recoveryEmail";

type Mode = "set" | "remove" | null;

/**
 * Cadastrar, trocar ou remover o e-mail de recuperação (issue #154). O app só
 * recebe o e-mail mascarado; para mudar, ela digita a senha atual.
 */
export function RecoveryEmailSection() {
  const { account } = useAuth();
  const [masked, setMasked] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [mode, setMode] = useState<Mode>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const refresh = useCallback(() => {
    account.recoveryEmail().then(
      (m) => {
        setMasked(m);
        setLoaded(true);
      },
      () => setLoaded(false),
    );
  }, [account]);
  useEffect(refresh, [refresh]);

  const open = (next: Mode) => {
    setMode(next);
    setEmail("");
    setPassword("");
    setError(null);
    if (next) setNotice(null);
  };

  const save = useGuardedAction(async () => {
    if (!mode) return;
    const problem = recoveryFormProblem(mode, email, password);
    setError(problem);
    if (problem) return;
    try {
      const next = await account.setRecoveryEmail(password, mode === "set" ? email.trim() : null);
      setMasked(next);
      setLoaded(true);
      open(null);
      setNotice(next ? "E-mail de recuperação salvo." : "E-mail de recuperação removido.");
    } catch (e) {
      setPassword("");
      setError(recoveryActionError(e));
    }
  });

  return (
    <>
      <Body muted>{RECOVERY_EXPLAIN}</Body>
      {loaded ? <Body>{recoveryStatusText(masked)}</Body> : null}
      {notice ? <Body muted>{notice}</Body> : null}
      {mode ? (
        <>
          {mode === "set" ? (
            <Field
              label={masked ? "Novo e-mail de recuperação" : "E-mail de recuperação"}
              testID="recovery-email"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
            />
          ) : null}
          <Field label="Senha atual" testID="recovery-password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" />
          <ErrorText>{error}</ErrorText>
          <ActionButton
            testID="recovery-save"
            label={mode === "set" ? "Salvar e-mail" : "Remover e-mail"}
            busyLabel="Salvando…"
            busy={save.isRunning}
            variant={mode === "set" ? "primary" : "danger"}
            onPress={() => void save.trigger()}
          />
          <ActionButton testID="recovery-cancel" label="Cancelar" onPress={() => open(null)} />
        </>
      ) : (
        <>
          <ActionButton
            testID="recovery-open"
            label={masked ? "Trocar e-mail de recuperação" : "Cadastrar e-mail de recuperação"}
            onPress={() => open("set")}
          />
          {masked ? <ActionButton testID="recovery-remove" label="Remover e-mail de recuperação" onPress={() => open("remove")} /> : null}
        </>
      )}
    </>
  );
}
