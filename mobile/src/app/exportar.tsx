import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { ExportPanel } from "@/features/insights/components/ExportPanel";
import { Body, Screen } from "@/shared/ui/Screen";

export default function ExportarScreen() {
  const { admin, user, profileChecked } = useAuth();
  return <Screen title="Exportar base">{admin ? <ExportPanel /> : <Body muted>{user && !profileChecked ? "Conferindo seu acesso…" : "Acesso só para a administração do projeto."}</Body>}</Screen>;
}
