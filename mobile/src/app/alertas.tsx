import { IncomingAlertsList } from "@/features/alerts/components/IncomingAlertsList";
import { Screen } from "@/shared/ui/Screen";

export default function AlertasScreen() {
  return (
    <Screen title="Alertas recebidos">
      <IncomingAlertsList />
    </Screen>
  );
}
