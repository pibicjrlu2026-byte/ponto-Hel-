import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { useResearcher } from "@/features/fieldwork/hooks/useResearcher";
import { ResearchPanel } from "@/features/research/components/ResearchPanel";
import { Body, Screen } from "@/shared/ui/Screen";

/** Painel de pesquisa e auditoria: só pesquisadoras (código da equipe) e admins. */
export default function PesquisaScreen() {
  const { admin } = useAuth();
  const { status } = useResearcher();
  if (admin || status === "researcher") return <ResearchPanel />;
  return (
    <Screen title="Pesquisa / Auditoria">
      <Body muted>{status === "loading" ? "Carregando…" : "Acesso só para a equipe do projeto. Entre com o código em Minha conta → Outros acessos."}</Body>
    </Screen>
  );
}
