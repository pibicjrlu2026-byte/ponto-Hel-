import { SessionsScreen } from "@/features/account/components/SessionsScreen";
import { AccessGate } from "@/features/auth/components/AccessGate";

export default function SessoesScreen() {
  return (
    <AccessGate title="Aparelhos conectados">
      <SessionsScreen />
    </AccessGate>
  );
}
