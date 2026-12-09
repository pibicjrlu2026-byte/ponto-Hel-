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

/** Avisa o ponto (destino do modo GPS ou o mais próximo) e os contatos que aceitaram o convite. Só aparece com login. */
export function HelpButton({ point, role, coords }: Props) {
  const { available, send, sending } = useHelpRequest(point, role, coords);
  if (!available) return null;
  return (
    <ActionButton
      testID="help-button"
      label="Avisar ponto e contatos"
      busyLabel="Enviando alerta…"
      busy={sending}
      accessibilityHint={HINT[role]}
      onPress={() => void send()}
    />
  );
}
