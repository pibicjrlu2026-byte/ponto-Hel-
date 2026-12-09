import { secureProfileCache } from "@/features/auth/data/profileCache";
import { firestoreContactsRepository } from "@/features/contacts/data/contactsRepository";
import { securePointsCache } from "@/features/points/data/pointsCacheStore";
import { ApiError } from "@/shared/api/client";
import { withTimeout } from "@/shared/async/withTimeout";
import { randomId } from "@/shared/crypto";
import { firebaseConfigured, getFirebase } from "@/shared/firebase/client";
import { lastKnownPosition } from "@/shared/location/locationWatcher";
import { cancelAlertsViaApi, sendAlertViaApi } from "../data/alertsApi";
import { firestoreAlertsRepository } from "../data/alertsRepository";
import { pendingHelpStore } from "../data/pendingHelpStore";
import { activeHelpFrom, activeHelpStore } from "../domain/activeHelp";
import { createCancelHelp } from "./cancelHelp";
import { createPendingHelp } from "./pendingHelp";
import { createRequestHelp } from "./requestHelp";
import { startTracking, stopTracking } from "./tracking";

const NO_RECIPIENTS_STATUS = 404;

/**
 * Sem internet o Firestore não responde nem falha: segura a gravação na
 * memória. Os tempos-limite devolvem o controle para o pedido ir para a fila
 * do aparelho (issue #75); a gravação segurada ainda sai se a rede voltar com
 * o app aberto, com o mesmo ID, então não duplica.
 */
export const CONTACTS_TIMEOUT_MS = 5_000;
export const DIRECT_TIMEOUT_MS = 10_000;

const listContactUids = async (uid: string) => (await withTimeout(firestoreContactsRepository.list(uid), CONTACTS_TIMEOUT_MS)).map((c) => c.uid);

/** Pedido de ajuda com as implementações reais (API, Firestore e trajeto). */
export const requestHelp = createRequestHelp({
  newKey: randomId,
  now: Date.now,
  sendViaApi: sendAlertViaApi,
  isNoRecipientsError: (e) => e instanceof ApiError && e.status === NO_RECIPIENTS_STATUS,
  listContactUids,
  sendDirect: (alert) => withTimeout(firestoreAlertsRepository.send(alert), DIRECT_TIMEOUT_MS),
  startTracking,
});

/** Nome do ponto avisado, pela lista guardada no aparelho (a fila não guarda nomes). */
async function pointName(pointId: string | null): Promise<{ id: string; name: string } | null> {
  if (!pointId) return null;
  const point = (await securePointsCache.load().catch(() => null))?.points.find((p) => p.id === pointId);
  return point ? { id: point.id, name: point.name } : null;
}

/** Pedido com fila no aparelho: o que não sai agora é reenviado com a mesma chave (issue #75). */
export const helpQueue = createPendingHelp({
  store: pendingHelpStore,
  requestHelp,
  newKey: randomId,
  now: Date.now,
  currentUid: () => (firebaseConfigured ? (getFirebase().auth.currentUser?.uid ?? null) : null),
  senderName: async (uid) => (await secureProfileCache.load(uid))?.name ?? null,
  latestPosition: lastKnownPosition,
  onDelivered: (result) => {
    void pointName(result.pointId).then((point) => {
      const active = activeHelpFrom(result, point, Date.now());
      if (active) activeHelpStore.set(active);
    });
  },
});

/** Cancelamento pela própria usuária (issue #146). */
export const cancelHelp = createCancelHelp({
  stopTracking,
  cancelViaApi: cancelAlertsViaApi,
  listContactUids,
  cancelDirect: (ids) => withTimeout(firestoreAlertsRepository.cancelOwn(ids), DIRECT_TIMEOUT_MS),
});
