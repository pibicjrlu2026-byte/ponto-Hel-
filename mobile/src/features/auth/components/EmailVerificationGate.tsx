import type { ReactNode } from "react";
import { needsEmailVerification } from "../domain/emailVerification";
import { useAuth } from "../hooks/AuthProvider";
import { emailDeferral, useEmailDeferred } from "../hooks/emailDeferral";
import { ConfirmEmailScreen } from "./ConfirmEmailScreen";

type Props = {
  children: ReactNode;
  /**
   * No início do estabelecimento: dá para deixar para depois (e sair). Na tela
   * do cadastro do ponto, não: enviar o cadastro pede o e-mail confirmado.
   */
  deferrable?: boolean;
  /** O que continua disponível enquanto o e-mail não foi confirmado. */
  footer?: ReactNode;
};

/** Estabelecimento sem e-mail confirmado vê "Confirme seu e-mail" no lugar da tela (issue #181). */
export function EmailVerificationGate({ children, deferrable = false, footer }: Props) {
  const { profile, profileLoading, account } = useAuth();
  const deferred = useEmailDeferred();
  if (!needsEmailVerification(profile, profileLoading)) return children;
  if (deferrable && deferred) return children;
  return deferrable ? (
    <ConfirmEmailScreen fullScreen onLater={() => emailDeferral.set(true)} onSignOut={() => void account.signOut()} />
  ) : (
    <ConfirmEmailScreen footer={footer} />
  );
}
