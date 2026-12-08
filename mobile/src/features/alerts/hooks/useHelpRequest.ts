import { Alert } from "react-native";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { firestoreContactsRepository } from "@/features/contacts/data/contactsRepository";
import { announce } from "@/shared/a11y/announce";
import type { Coordinates } from "@/shared/geo/geo";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { confirmDialog } from "@/shared/ui/confirm";
import { activeHelpStore } from "../domain/activeHelp";
import { describeRecipients, helpResultAnnouncement, helpResultNotice, NO_ONE_TO_NOTIFY, type Notice } from "../domain/helpMessages";
import { requestHelp } from "../useCases/helpService";

const show = ({ title, message }: Notice) => Alert.alert(title, message);

export type HelpPoint = { id: string; name: string };

/**
 * Confirma quem será avisado, envia o pedido e conta o resultado (também ao
 * leitor de tela). No modo GPS o ponto é o destino escolhido (issue #107).
 */
export function useHelpRequest(point: HelpPoint | null, toDestination: boolean, coords: Coordinates | null) {
  const { user, profile, verified } = useAuth();

  const { trigger, isRunning } = useGuardedAction(async () => {
    if (!user || !profile) return;
    const contacts = await firestoreContactsRepository.list(user.uid).catch(() => []);
    if (!point && contacts.length === 0) return show(NO_ONE_TO_NOTIFY);
    const ok = await confirmDialog({
      title: "Enviar alerta?",
      message: `Vamos avisar ${describeRecipients(Boolean(point), contacts.length, toDestination)} com a sua localização.`,
      confirmLabel: "Enviar",
    });
    if (!ok) return;
    const result = await requestHelp({ uid: user.uid, name: profile.name, coords, pointId: point?.id ?? null, toDestination });
    if (result.pointId && result.sent > 0) {
      activeHelpStore.set({ pointId: result.pointId, pointName: result.pointId === point?.id ? point.name : null, startedAt: Date.now() });
    }
    announce(helpResultAnnouncement(result));
    show(helpResultNotice(result));
  });

  return { available: Boolean(user && profile && verified), send: trigger, sending: isRunning };
}
