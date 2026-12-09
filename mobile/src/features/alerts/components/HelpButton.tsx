import { useRouter } from "expo-router";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import type { Coordinates } from "@/shared/geo/geo";
import { ActionButton } from "@/shared/ui/ActionButton";
import type { PointRole } from "../domain/helpMessages";
import { useHelpRequest, type HelpPoint } from "../hooks/useHelpRequest";

/** point: o destino do modo GPS, o ponto escolhido na lista ou o mais próximo (role diz qual). */
type Props = { point: HelpPoint | null; role: PointRole; coords: Coordinates | null };

const HINT: Record<PointRole, string> = {
  nearest: "Envia sua localização ao ponto mais próximo e aos contatos de confiança",
  chosen: "Envia sua localização ao ponto que você escolheu e aos contatos de confiança",
  destination: "Envia sua localização ao ponto para onde você está indo e aos contatos de confiança",
};

/**
 * Avisa o ponto (destino do modo GPS ou o mais próximo) e os contatos que
 * aceitaram o convite. Sem login, o botão leva ao Entrar em vez de sumir: o
 * tour promete "ajuda em um toque" e ela precisa saber o que falta.
 */
export function HelpButton({ point, role, coords }: Props) {
  const router = useRouter();
  const { user } = useAuth();
  const { available, send, sending } = useHelpRequest(point, role, coords);
  if (!user) {
    return (
      <ActionButton
        testID="help-signin"
        label="Entre para avisar ponto e contatos"
        accessibilityHint="O alerta precisa de uma conta para chegar aos seus contatos"
        variant="primary"
        onPress={() => router.push("/entrar")}
      />
    );
  }
  if (!available) return null;
  return (
    <ActionButton
      testID="help-button"
      variant="primary"
      label="Avisar ponto e contatos"
      busyLabel="Enviando alerta…"
      busy={sending}
      accessibilityHint={HINT[role]}
      onPress={() => void send()}
    />
  );
}
