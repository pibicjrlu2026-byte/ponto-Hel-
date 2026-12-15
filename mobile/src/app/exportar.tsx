import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { ExportPanel } from "@/features/insights/components/ExportPanel";
import { Body, Screen } from "@/shared/ui/Screen";

export default function ExportarScreen() {
  const { admin } = useAuth();
  return <Screen title="Exportar base">{admin ? <ExportPanel /> : <Body>Acesso restrito.</Body>}</Screen>;
}
