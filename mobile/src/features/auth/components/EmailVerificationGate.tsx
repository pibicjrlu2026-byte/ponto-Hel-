import type { ReactNode } from "react";
import { needsEmailVerification } from "../domain/emailVerification";
import { useAuth } from "../hooks/AuthProvider";
import { ConfirmEmailScreen } from "./ConfirmEmailScreen";

/** Estabelecimento sem e-mail confirmado vê "Confirme seu e-mail" no lugar da tela (issue #181). */
export function EmailVerificationGate({ children }: { children: ReactNode }) {
  const { profile, profileLoading, account } = useAuth();
  if (needsEmailVerification(profile, profileLoading)) return <ConfirmEmailScreen onSignOut={() => void account.signOut()} />;
  return children;
}
