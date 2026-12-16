import { useCallback, useEffect, useState } from "react";
import { apiEmailVerifier } from "@/features/auth/data/apiEmailVerifier";
import { codeProblem, confirmErrorMessage, type EmailVerifier } from "@/features/auth/domain/emailVerification";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { ActionButton } from "@/shared/ui/ActionButton";
import { Body, ErrorText, Field } from "@/shared/ui/Screen";
import {
  COMPANY_RECOVERY_EXPLAIN,
  companySendError,
  RECOVERY_EXPLAIN,
  recoveryActionError,
  recoveryFormProblem,
  recoveryStatusText,
} from "../domain/recoveryEmail";

/** "code": estabelecimento digitando o código enviado para o e-mail novo. */
type Mode = "set" | "remove" | "code" | null;

/**
 * Cadastrar, trocar ou remover o e-mail de recuperação (issue #154). O app só
 * recebe o e-mail mascarado; para mudar, ela digita a senha atual.
 *
 * Estabelecimento (issue #181): o e-mail é obrigatório e confirmado, então não
 * há "remover", e trocar manda um código para o e-mail novo. Só depois do
 * código certo ele vira o e-mail da conta (o servidor recusa a troca direta).
 */
export function RecoveryEmailSection({ verifier = apiEmailVerifier }: { verifier?: EmailVerifier }) {
  const { account, profile, reload } = useAuth();
  const company = profile?.role === "company";
  const [masked, setMasked] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [mode, setMode] = useState<Mode>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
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
    setCode("");
    setError(null);
    if (next) setNotice(null);
  };

  const sendCode = async () => {
    try {
      await account.confirmPassword(password);
      const sent = await verifier.send(email.trim());
      open("code");
      setNotice(`Enviamos um código para ${sent.email}. Ele vale por 15 minutos.`);
    } catch (e) {
      setPassword("");
      setError(companySendError(e));
    }
  };

  const confirmCode = async () => {
    const problem = codeProblem(code);
    setError(problem);
    if (problem) return;
    try {
      await verifier.confirm(code);
      open(null);
      refresh();
      setNotice("E-mail confirmado e salvo.");
      // O aviso "confirme seu e-mail" some na hora, sem reabrir o app.
      void reload();
    } catch (e) {
      setError(confirmErrorMessage(e));
    }
  };

  const save = useGuardedAction(async () => {
    if (!mode) return;
    if (mode === "code") return confirmCode();
    const problem = recoveryFormProblem(mode, email, password);
    setError(problem);
    if (problem) return;
    if (company && mode === "set") return sendCode();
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
      <Body muted>{company ? COMPANY_RECOVERY_EXPLAIN : RECOVERY_EXPLAIN}</Body>
      {loaded ? <Body>{recoveryStatusText(masked)}</Body> : null}
      {notice ? <Body muted>{notice}</Body> : null}
      {mode === "code" ? (
        <>
          <Field label="Código de 6 números" testID="recovery-code" value={code} onChangeText={setCode} keyboardType="number-pad" autoComplete="one-time-code" maxLength={7} />
          <ErrorText>{error}</ErrorText>
          <ActionButton testID="recovery-confirm" label="Confirmar e-mail" busyLabel="Confirmando…" busy={save.isRunning} onPress={() => void save.trigger()} />
          <ActionButton testID="recovery-cancel" label="Cancelar" onPress={() => open(null)} />
        </>
      ) : mode ? (
        <>
          {mode === "set" ? (
            <Field
              label={company ? (masked ? "Novo e-mail do ponto" : "E-mail do ponto") : masked ? "Novo e-mail de recuperação" : "E-mail de recuperação"}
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
            label={mode === "remove" ? "Remover e-mail" : company ? "Enviar código" : "Salvar e-mail"}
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
            label={`${masked ? "Trocar" : "Cadastrar"} e-mail ${company ? "do ponto" : "de recuperação"}`}
            onPress={() => open("set")}
          />
          {masked && !company ? <ActionButton testID="recovery-remove" label="Remover e-mail de recuperação" onPress={() => open("remove")} /> : null}
        </>
      )}
    </>
  );
}
