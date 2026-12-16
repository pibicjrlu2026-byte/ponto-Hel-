import type { ReactNode } from "react";
import { ActionButton } from "@/shared/ui/ActionButton";
import { LoadingScreen } from "@/shared/ui/LoadingState";
import { Body, ErrorText, Field, Screen } from "@/shared/ui/Screen";
import type { EmailVerifier } from "../domain/emailVerification";
import { useEmailVerification } from "../hooks/useEmailVerification";

/** Abre no lugar do início (sem cabeçalho): respeita a barra de status. */
const TOP_EDGES = ["top", "bottom", "left", "right"] as const;

type Props = {
  verifier?: EmailVerifier;
  onSignOut?: () => void;
  /** "Fazer isso depois": entra no app sem confirmar (o envio do ponto continua pedindo). */
  onLater?: () => void;
  /** No lugar do início, sem cabeçalho. */
  fullScreen?: boolean;
  footer?: ReactNode;
};

/**
 * "Confirme seu e-mail" (issue #181): o estabelecimento só envia o cadastro do
 * ponto depois de digitar o código que chegou no e-mail. Se o envio falhar,
 * ele não fica preso: pode deixar para depois e entrar.
 */
export function ConfirmEmailScreen({ verifier, onSignOut, onLater, fullScreen = false, footer }: Props) {
  const v = useEmailVerification(verifier);
  const edges = fullScreen ? [...TOP_EDGES] : undefined;
  const later = onLater ? <ActionButton testID="email-depois" label="Fazer isso depois" variant="link" onPress={onLater} /> : null;

  if (v.loading) {
    return <LoadingScreen message="Preparando a confirmação…" detail="Só mais um instante para carregar seus dados." edges={edges} />;
  }

  if (v.askingEmail) {
    return (
      <Screen title="Confirme seu e-mail" edges={edges}>
        <Body>Para cadastrar o ponto, confirme o e-mail do ponto de acolhimento. Ele também serve para recuperar a senha.</Body>
        <Field label="E-mail" testID="confirmar-email" value={v.email} onChangeText={v.setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
        <ErrorText>{v.error}</ErrorText>
        <ActionButton testID="enviar-codigo" label="Enviar código" busyLabel="Enviando…" busy={v.send.isRunning} variant="primary" onPress={() => void v.send.trigger()} />
        {v.sentTo ? <ActionButton label="Voltar" onPress={v.cancelEdit} /> : null}
        {later}
        {onSignOut ? <ActionButton label="Sair" variant="link" onPress={onSignOut} /> : null}
      {footer}
      </Screen>
    );
  }

  const resendLabel = v.cooldown > 0 ? `Reenviar em ${v.cooldown} s` : "Reenviar código";
  return (
    <Screen title="Confirme seu e-mail" edges={edges}>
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
      {later}
      {onSignOut ? <ActionButton label="Sair" variant="link" onPress={onSignOut} /> : null}
      {footer}
    </Screen>
  );
}
