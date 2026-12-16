import { AccessGate } from "@/features/auth/components/AccessGate";
import { ContactsPanel } from "@/features/contacts/components/ContactsPanel";
import { SensitiveGate } from "@/features/disguise/components/SensitiveGate";
import { Screen } from "@/shared/ui/Screen";

export default function ContatosScreen() {
  // Pede o código do disfarce de novo antes de mostrar (issue #147).
  return (
    <AccessGate title="Contatos de confiança" role="user">
      <SensitiveGate>
        <Screen title="Contatos de confiança">
          <ContactsPanel />
        </Screen>
      </SensitiveGate>
    </AccessGate>
  );
}
