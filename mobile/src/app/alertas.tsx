import { IncomingAlertsList } from "@/features/alerts/components/IncomingAlertsList";
import { SensitiveGate } from "@/features/disguise/components/SensitiveGate";
import { Screen } from "@/shared/ui/Screen";

export default function AlertasScreen() {
  // Pede o código do disfarce de novo antes de mostrar (issue #147).
  return (
    <SensitiveGate>
      <Screen title="Alertas recebidos">
        <IncomingAlertsList />
      </Screen>
    </SensitiveGate>
  );
}
