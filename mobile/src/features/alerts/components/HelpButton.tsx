import type { Coordinates } from "@/shared/geo/geo";
import { ActionButton } from "@/shared/ui/ActionButton";
import { useHelpRequest } from "../hooks/useHelpRequest";

type Props = { nearestPointId: string | null; coords: Coordinates | null };

/** Avisa o ponto aprovado mais próximo e os contatos que aceitaram o convite. Só aparece com login. */
export function HelpButton({ nearestPointId, coords }: Props) {
  const { available, send, sending } = useHelpRequest(nearestPointId, coords);
  if (!available) return null;
  return (
    <ActionButton
      testID="help-button"
      label="Avisar ponto e contatos"
      busyLabel="Enviando alerta…"
      busy={sending}
      accessibilityHint="Envia sua localização ao ponto mais próximo e aos contatos de confiança"
      onPress={() => void send()}
    />
  );
}
