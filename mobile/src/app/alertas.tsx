import { IncomingAlertsList } from "@/features/alerts/components/IncomingAlertsList";
import { SentAlertsList } from "@/features/alerts/components/SentAlertsList";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { SensitiveGate } from "@/features/disguise/components/SensitiveGate";
import { Screen, SectionTitle } from "@/shared/ui/Screen";

/**
 * Histórico de alertas (issue #185). A usuária vê os que enviou (e avalia o
 * atendimento) e os que recebeu como contato de confiança; o estabelecimento
 * vê os que recebeu. Pede o código do disfarce de novo antes de mostrar (issue #147).
 */
export default function AlertasScreen() {
  const { profile } = useAuth();
  const user = profile?.role === "user";
  return (
    <SensitiveGate>
      <Screen title="Histórico de alertas">
        {user ? (
          <>
            <SectionTitle>Enviados por você</SectionTitle>
            <SentAlertsList />
            <SectionTitle>Recebidos</SectionTitle>
          </>
        ) : null}
        <IncomingAlertsList />
      </Screen>
    </SensitiveGate>
  );
}
