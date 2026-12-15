import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { useResearcher } from "@/features/fieldwork/hooks/useResearcher";
import { ResearchPanel } from "@/features/research/components/ResearchPanel";
import { Body, Screen } from "@/shared/ui/Screen";

/** Painel de pesquisa e auditoria: só contas com acesso de pesquisadora ou admin. */
export default function PesquisaScreen() {
  const { admin } = useAuth();
  const { status } = useResearcher();
  if (admin || status === "researcher") return <ResearchPanel admin={admin} />;
  return (
    <Screen title="Auditoria de pesquisa">
      <Body muted>{status === "loading" ? "Carregando…" : "Acesso só para a equipe do projeto. Entre com o código em Minha conta → Outros acessos."}</Body>
    </Screen>
  );
}
