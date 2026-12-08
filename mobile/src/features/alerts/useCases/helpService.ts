import { firestoreContactsRepository } from "@/features/contacts/data/contactsRepository";
import { ApiError } from "@/shared/api/client";
import { randomId } from "@/shared/crypto";
import { sendAlertViaApi } from "../data/alertsApi";
import { firestoreAlertsRepository } from "../data/alertsRepository";
import { createRequestHelp } from "./requestHelp";
import { startTracking } from "./tracking";

const NO_RECIPIENTS_STATUS = 404;

/** Pedido de ajuda com as implementações reais (API, Firestore e trajeto). */
export const requestHelp = createRequestHelp({
  newKey: randomId,
  now: Date.now,
  sendViaApi: sendAlertViaApi,
  isNoRecipientsError: (e) => e instanceof ApiError && e.status === NO_RECIPIENTS_STATUS,
  listContactUids: async (uid) => (await firestoreContactsRepository.list(uid)).map((c) => c.uid),
  sendDirect: (alert) => firestoreAlertsRepository.send(alert),
  startTracking,
});
