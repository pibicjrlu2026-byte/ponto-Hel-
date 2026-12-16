import { useState } from "react";
import { Linking } from "react-native";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { firestoreContactsRepository } from "@/features/contacts/data/contactsRepository";
import { EMERGENCY_NUMBER } from "@/features/emergency/emergencyNumber";
import { announce } from "@/shared/a11y/announce";
import { withTimeout } from "@/shared/async/withTimeout";
import type { Coordinates } from "@/shared/geo/geo";
import { requestCurrentPosition } from "@/shared/location/currentPosition";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { showAlert } from "@/shared/ui/appAlert";
import { confirmDialog } from "@/shared/ui/confirm";
import { activeHelpFrom, activeHelpStore } from "../domain/activeHelp";
import {
  helpConfirmMessage,
  type PointRole,
  HELP_FAILED,
  HELP_FAILED_ANNOUNCEMENT,
  helpResultAnnouncement,
  helpResultNotice,
  NO_POSITION,
  type Notice,
} from "../domain/helpMessages";
import { CONTACTS_TIMEOUT_MS, helpQueue } from "../useCases/helpService";

/** Quanto o alerta espera pela posição quando o mapa ainda não a tem. */
const POSITION_TIMEOUT_MS = 6_000;

const show = ({ title, message }: Notice) => showAlert(title, message);

/**
 * Falhou: oferece tentar de novo ou ligar para o 190 na mesma caixa (issue #157).
 * O pedido já está guardado; "Tentar de novo" reenvia o mesmo, com a mesma chave (issue #75).
 */
function showFailure(retry: () => void) {
  showAlert(HELP_FAILED.title, HELP_FAILED.message, [
    { text: "Fechar", style: "cancel" },
    { text: "Tentar de novo", onPress: retry },
    { text: `Ligar ${EMERGENCY_NUMBER}`, style: "destructive", onPress: () => void Linking.openURL(`tel:${EMERGENCY_NUMBER}`) },
  ]);
}

/** distance: metros até o ponto, para a confirmação dizer a que distância ele está (issue #162). */
export type HelpPoint = { id: string; name: string; distance?: number | null };

/**
 * Confirma quem será avisado, envia o pedido e conta o resultado (também ao
 * leitor de tela). No modo GPS o ponto é o destino escolhido (issue #107).
 * "Enviando…" só aparece depois da confirmação, e erro nunca fica em silêncio (issue #157).
 */
export function useHelpRequest(point: HelpPoint | null, role: PointRole, coords: Coordinates | null, onSent?: () => void) {
  const { user, profile, profileLoading, ensureProfile } = useAuth();
  const [sending, setSending] = useState(false);

  const deliver = async (uid: string, name: string, found: Coordinates | null) => {
    setSending(true);
    try {
      // Sem posição no mapa ainda: tenta uma leitura rápida, mas o alerta sai de qualquer jeito.
      const here = coords ?? found ?? (await requestCurrentPosition(POSITION_TIMEOUT_MS).catch(() => null));
      const result = await helpQueue.send({ uid, name, coords: here, pointId: point?.id ?? null, role });
      const active = activeHelpFrom(result, point, Date.now());
      if (active) activeHelpStore.set(active);
      announce(helpResultAnnouncement(result));
      // Saiu para todos: o cartão do alerta já diz tudo, sem uma janela para ela fechar.
      if (!active || result.failed > 0) show(helpResultNotice(result));
      onSent?.();
    } catch {
      announce(HELP_FAILED_ANNOUNCEMENT);
      showFailure(() => void helpQueue.flush());
    } finally {
      setSending(false);
    }
  };

  const { trigger } = useGuardedAction(async () => {
    // Logo depois do disfarce o perfil pode ainda estar chegando (issue #156): espera por ele.
    const sender = profile ?? (await ensureProfile());
    if (!user) return;
    if (!sender) return showAlert("Não foi possível abrir sua conta", "Confira a internet e toque em Gerar alerta de novo. Em perigo agora, ligue 190.");
    // Sem internet a lista pode não vir: a confirmação não espera por ela (issue #75).
    const contacts = await withTimeout(firestoreContactsRepository.list(user.uid), CONTACTS_TIMEOUT_MS).catch(() => null);
    // A lista de pontos pode não ter chegado: com a posição, o servidor acha o mais próximo, a qualquer distância.
    const found = coords ?? (!point && contacts?.length === 0 ? await requestCurrentPosition(POSITION_TIMEOUT_MS).catch(() => null) : null);
    if (!point && contacts?.length === 0 && !found) return show(NO_POSITION);
    const ok = await confirmDialog({
      title: "Enviar alerta?",
      message: helpConfirmMessage(point ?? (found && contacts?.length === 0 ? { name: "" } : null), contacts ? contacts.length : null, role),
      confirmLabel: "Enviar",
    });
    if (!ok) return;
    await deliver(user.uid, sender.name, found);
  });

  // O botão aparece já com o perfil guardado no aparelho ou enquanto ele carrega (issue #156).
  return { available: Boolean(user && (profile || profileLoading)), send: trigger, sending };
}
