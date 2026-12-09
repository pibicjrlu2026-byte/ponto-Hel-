import { firestoreContactsRepository } from "@/features/contacts/data/contactsRepository";
import { ApiError } from "@/shared/api/client";
import { randomId } from "@/shared/crypto";
import { cancelAlertsViaApi, sendAlertViaApi } from "../data/alertsApi";
import { firestoreAlertsRepository } from "../data/alertsRepository";
import { createCancelHelp } from "./cancelHelp";
import { createRequestHelp } from "./requestHelp";
import { startTracking, stopTracking } from "./tracking";

const NO_RECIPIENTS_STATUS = 404;

const listContactUids = async (uid: string) => (await firestoreContactsRepository.list(uid)).map((c) => c.uid);

/** Pedido de ajuda com as implementações reais (API, Firestore e trajeto). */
export const requestHelp = createRequestHelp({
  newKey: randomId,
  now: Date.now,
  sendViaApi: sendAlertViaApi,
  isNoRecipientsError: (e) => e instanceof ApiError && e.status === NO_RECIPIENTS_STATUS,
  listContactUids,
  sendDirect: (alert) => firestoreAlertsRepository.send(alert),
  startTracking,
});

/** Cancelamento pela própria usuária (issue #146). */
export const cancelHelp = createCancelHelp({
  stopTracking,
  cancelViaApi: cancelAlertsViaApi,
  listContactUids,
  cancelDirect: (ids) => firestoreAlertsRepository.cancelOwn(ids),
});
