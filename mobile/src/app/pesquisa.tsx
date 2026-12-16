import { useRouter } from "expo-router";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { useResearcher } from "@/features/fieldwork/hooks/useResearcher";
import { ResearchPanel } from "@/features/research/components/ResearchPanel";
import { ActionButton } from "@/shared/ui/ActionButton";
import { Body, Screen } from "@/shared/ui/Screen";

/** Painel de pesquisa e auditoria: só contas com acesso de pesquisadora ou admin. */
export default function PesquisaScreen() {
  const { user, admin, profile, profileChecked } = useAuth();
  const { status } = useResearcher();
  const router = useRouter();
  if (admin || status === "researcher") return <ResearchPanel admin={admin} />;
  return (
    <Screen title="Painel da equipe">
      <Body muted>
        {status === "loading" || (user && !profileChecked)
          ? "Conferindo seu acesso…"
          : !user
            ? "Entre com uma conta da equipe do projeto para abrir o painel."
            : profile?.role === "user"
              ? "Acesso só para a equipe do projeto. Se você recebeu um código, use-o em Perfil, em Outros acessos."
              : "Acesso só para a equipe do projeto. Contas de ponto de acolhimento não abrem o painel."}
      </Body>
      {user ? null : <ActionButton label="Entrar" variant="primary" onPress={() => router.replace("/entrar")} />}
    </Screen>
  );
}
