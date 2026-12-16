import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { ActionButton } from "@/shared/ui/ActionButton";
import { SkeletonList } from "@/shared/ui/LoadingState";
import { Body, Screen } from "@/shared/ui/Screen";
import type { Role } from "../domain/types";
import { useAuth } from "../hooks/AuthProvider";

type Props = { title: string; children: ReactNode; /** Tela de um perfil só; sem isso, basta estar na conta. */ role?: Role };

const WRONG_ROLE: Record<Role, string> = {
  company: "Esta tela é das contas de ponto de acolhimento.",
  user: "Esta tela é das contas pessoais.",
};

/**
 * Link direto, notificação ou voltar do navegador podem abrir uma tela de outro
 * perfil ou de quem já saiu. Diz o que falta, com a saída certa, em vez de
 * mostrar a tela vazia ou um erro que não é de verdade.
 */
export function AccessGate({ title, role, children }: Props) {
  const router = useRouter();
  const { user, profile, profileChecked } = useAuth();
  if (user && profile && (!role || profile.role === role)) return <>{children}</>;
  if (user && !profile && !profileChecked) {
    return (
      <Screen title={title}>
        <SkeletonList rows={2} />
      </Screen>
    );
  }
  const signedOut = !user;
  return (
    <Screen title={title}>
      <Body muted>{signedOut ? "Entre na sua conta para abrir esta tela." : profile && role ? WRONG_ROLE[role] : "Não deu para carregar sua conta. Confira a internet e tente de novo."}</Body>
      <ActionButton testID="access-gate" label={signedOut ? "Entrar" : "Voltar ao início"} variant="primary" onPress={() => router.replace(signedOut ? "/entrar" : "/")} />
    </Screen>
  );
}
