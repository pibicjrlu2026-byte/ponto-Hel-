import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { InsightsPanel } from "@/features/insights/components/InsightsPanel";
import { Body, Screen } from "@/shared/ui/Screen";

export default function IndicadoresScreen() {
  const { admin } = useAuth();
  return <Screen title="Indicadores e exportação">{admin ? <InsightsPanel /> : <Body>Acesso restrito.</Body>}</Screen>;
}
