import { ActionButton } from "@/shared/ui/ActionButton";
import { Body, ErrorText, Field, Screen } from "@/shared/ui/Screen";
import type { EmailVerifier } from "../domain/emailVerification";
import { useEmailVerification } from "../hooks/useEmailVerification";

/**
 * "Confirme seu e-mail" (issue #181): o estabelecimento só segue para o
 * cadastro do ponto depois de digitar o código que chegou no e-mail.
 */
/** Abre no lugar do início (sem cabeçalho): respeita a barra de status. */
const TOP_EDGES = ["top", "bottom", "left", "right"] as const;

export function ConfirmEmailScreen({ verifier, onSignOut }: { verifier?: EmailVerifier; onSignOut?: () => void }) {
  const v = useEmailVerification(verifier);

  if (v.loading) {
    return (
      <Screen title="Confirme seu e-mail" edges={[...TOP_EDGES]}>
        <Body muted>Carregando…</Body>
      </Screen>
    );
  }

  if (v.askingEmail) {
    return (
      <Screen title="Confirme seu e-mail" edges={[...TOP_EDGES]}>
        <Body>Para cadastrar o ponto, confirme o e-mail do estabelecimento. Ele também serve para recuperar a senha.</Body>
        <Field label="E-mail" testID="confirmar-email" value={v.email} onChangeText={v.setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
        <ErrorText>{v.error}</ErrorText>
        <ActionButton testID="enviar-codigo" label="Enviar código" busyLabel="Enviando…" busy={v.send.isRunning} variant="primary" onPress={() => void v.send.trigger()} />
        {v.sentTo ? <ActionButton label="Voltar" onPress={v.cancelEdit} /> : null}
        {onSignOut ? <ActionButton label="Sair" onPress={onSignOut} /> : null}
      </Screen>
    );
  }

  const resendLabel = v.cooldown > 0 ? `Reenviar em ${v.cooldown} s` : "Reenviar código";
  return (
    <Screen title="Confirme seu e-mail" edges={[...TOP_EDGES]}>
      <Body>Enviamos um código de 6 números para {v.sentTo}. Ele vale por 15 minutos.</Body>
      <Field label="Código" testID="codigo" value={v.code} onChangeText={v.setCode} keyboardType="number-pad" maxLength={7} autoComplete="one-time-code" />
      <ErrorText>{v.error}</ErrorText>
      <ActionButton testID="confirmar-codigo" label="Confirmar" busyLabel="Conferindo…" busy={v.confirm.isRunning} variant="primary" onPress={() => void v.confirm.trigger()} />
      <ActionButton
        testID="reenviar-codigo"
        label={resendLabel}
        disabled={v.cooldown > 0}
        busy={v.send.isRunning}
        busyLabel="Enviando…"
        onPress={() => (v.email ? void v.send.trigger() : v.changeEmail())}
      />
      <ActionButton testID="trocar-email" label="Trocar e-mail" onPress={v.changeEmail} />
      {onSignOut ? <ActionButton label="Sair" onPress={onSignOut} /> : null}
    </Screen>
  );
}
