import type { Coordinates } from "@/shared/geo/geo";
import { ActionButton } from "@/shared/ui/ActionButton";
import { useHelpRequest, type HelpPoint } from "../hooks/useHelpRequest";

/** point: o destino do modo GPS (toDestination) ou o ponto mais próximo. */
type Props = { point: HelpPoint | null; toDestination: boolean; coords: Coordinates | null };

/** Avisa o ponto (destino do modo GPS ou o mais próximo) e os contatos que aceitaram o convite. Só aparece com login. */
export function HelpButton({ point, toDestination, coords }: Props) {
  const { available, send, sending } = useHelpRequest(point, toDestination, coords);
  if (!available) return null;
  return (
    <ActionButton
      testID="help-button"
      label="Avisar ponto e contatos"
      busyLabel="Enviando alerta…"
      busy={sending}
      accessibilityHint={
        toDestination
          ? "Envia sua localização ao ponto para onde você está indo e aos contatos de confiança"
          : "Envia sua localização ao ponto mais próximo e aos contatos de confiança"
      }
      onPress={() => void send()}
    />
  );
}
