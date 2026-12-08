import { Alert } from "react-native";
import { listContacts } from "@/data/contacts";
import { requestHelp } from "@/services/alerting";
import type { Coordinates } from "@/domain/geo";
import { usePalette } from "@/ui/theme";
import { useGuardedAction } from "@/ui/hooks/useGuardedAction";
import { useAuth } from "@/ui/providers/AuthProvider";
import { ActionButton } from "./ActionButton";

function confirm(message: string): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert("Enviar alerta?", message, [
      { text: "Cancelar", style: "cancel", onPress: () => resolve(false) },
      { text: "Enviar", style: "destructive", onPress: () => resolve(true) },
    ], { cancelable: true, onDismiss: () => resolve(false) });
  });
}

type Props = { nearestPointId: string | null; coords: Coordinates | null };

/** Avisa o ponto aprovado mais próximo e os contatos que aceitaram o convite. */
export function AlertButton({ nearestPointId, coords }: Props) {
  const palette = usePalette();
  const { user, profile, verified } = useAuth();

  const { trigger, isRunning } = useGuardedAction(async () => {
    if (!user || !profile) return;
    const contacts = await listContacts(user.uid).catch(() => []);
    if (!nearestPointId && contacts.length === 0) {
      Alert.alert("Ninguém para avisar", "Ainda não há ponto próximo nem contato de confiança. Ligue para o 190 se estiver em perigo.");
      return;
    }
    const who = [nearestPointId ? "o ponto mais próximo" : null, contacts.length ? `${contacts.length} contato(s)` : null].filter(Boolean).join(" e ");
    if (!(await confirm(`Vamos avisar ${who} com a sua localização.`))) return;
    const { sent, failed } = await requestHelp({ uid: user.uid, name: profile.name, coords, nearestPointId });
    if (sent === 0 && failed === 0) {
      Alert.alert("Ninguém para avisar", "Não encontramos ponto aprovado por perto nem contato. Ligue para o 190 se estiver em perigo.");
      return;
    }
    Alert.alert(
      failed ? "Alerta enviado em parte" : "Alerta enviado",
      failed ? `${sent} enviado(s), ${failed} falharam. Ligue para o 190 se puder.` : `${sent} destinatário(s) avisado(s). Sua localização será compartilhada por 30 minutos enquanto o app estiver aberto.`,
    );
  });

  if (!user || !verified || !profile) return null;
  return (
    <ActionButton
      label="Avisar ponto e contatos"
      busyLabel="Enviando alerta…"
      busy={isRunning}
      background={palette.surface}
      color={palette.emergency}
      accessibilityHint="Envia sua localização ao ponto mais próximo e aos contatos de confiança"
      onPress={() => void trigger()}
    />
  );
}
