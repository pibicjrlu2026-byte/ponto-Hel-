import { Alert } from "react-native";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { firestoreContactsRepository } from "@/features/contacts/data/contactsRepository";
import { announce } from "@/shared/a11y/announce";
import type { Coordinates } from "@/shared/geo/geo";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { confirmDialog } from "@/shared/ui/confirm";
import { describeRecipients, helpResultAnnouncement, helpResultNotice, NO_ONE_TO_NOTIFY, type Notice } from "../domain/helpMessages";
import { requestHelp } from "../useCases/helpService";

const show = ({ title, message }: Notice) => Alert.alert(title, message);

/** Confirma quem será avisado, envia o pedido e conta o resultado (também ao leitor de tela). */
export function useHelpRequest(nearestPointId: string | null, coords: Coordinates | null) {
  const { user, profile, verified } = useAuth();

  const { trigger, isRunning } = useGuardedAction(async () => {
    if (!user || !profile) return;
    const contacts = await firestoreContactsRepository.list(user.uid).catch(() => []);
    if (!nearestPointId && contacts.length === 0) return show(NO_ONE_TO_NOTIFY);
    const ok = await confirmDialog({
      title: "Enviar alerta?",
      message: `Vamos avisar ${describeRecipients(Boolean(nearestPointId), contacts.length)} com a sua localização.`,
      confirmLabel: "Enviar",
    });
    if (!ok) return;
    const result = await requestHelp({ uid: user.uid, name: profile.name, coords, nearestPointId });
    announce(helpResultAnnouncement(result));
    show(helpResultNotice(result));
  });

  return { available: Boolean(user && profile && verified), send: trigger, sending: isRunning };
}
