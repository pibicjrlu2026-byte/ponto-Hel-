import { collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, Timestamp, type WithFieldValue } from "firebase/firestore";
import { randomBytes } from "@/shared/crypto";
import { markAlertReceiver } from "@/features/notifications/data/alertChannels";
import { getFirebase } from "@/shared/firebase/client";
import {
  INVITE_CLOCK_MARGIN_MS,
  INVITE_CODE_LENGTH,
  INVITE_TTL_MS,
  InviteError,
  normalizeInviteCode,
  randomInviteCode,
  type Contact,
} from "../domain/invite";

/** invites/{code} */
type InviteDoc = { fromUid: string; fromName: string; createdAt: Date; expiresAt: Date };
/** users/{uid}/contacts/{contactUid} */
type ContactDoc = { contactName: string; inviteCode: string; createdAt: Date };

export interface ContactsRepository {
  /** Convite de uso único para alguém virar contato de confiança (issue #40). */
  createInvite(uid: string, name: string): Promise<string>;
  /** Quem recebeu o código aceita e passa a receber os alertas de quem convidou. Devolve o nome de quem convidou. */
  acceptInvite(code: string, myUid: string, myName: string): Promise<string>;
  list(uid: string): Promise<Contact[]>;
  remove(uid: string, contactUid: string): Promise<void>;
}

export const firestoreContactsRepository: ContactsRepository = {
  async createInvite(uid, name) {
    const code = randomInviteCode(randomBytes(INVITE_CODE_LENGTH));
    const invite: WithFieldValue<InviteDoc> = {
      fromUid: uid,
      fromName: name,
      createdAt: serverTimestamp(),
      expiresAt: Timestamp.fromMillis(Date.now() + INVITE_TTL_MS - INVITE_CLOCK_MARGIN_MS),
    };
    await setDoc(doc(getFirebase().db, "invites", code), invite);
    return code;
  },

  async acceptInvite(code, myUid, myName) {
    const { db } = getFirebase();
    const normalized = normalizeInviteCode(code);
    const invite = await getDoc(doc(db, "invites", normalized));
    if (!invite.exists()) throw new InviteError("Código inválido.");
    const { fromUid, fromName } = invite.data() as InviteDoc;
    if (fromUid === myUid) throw new InviteError("Esse código é seu. Envie para a pessoa de confiança.");
    const contact: WithFieldValue<ContactDoc> = { contactName: myName, inviteCode: normalized, createdAt: serverTimestamp() };
    await setDoc(doc(db, "users", fromUid, "contacts", myUid), contact);
    // Agora este aparelho recebe alertas: cria os canais de aviso (issue #142).
    void markAlertReceiver();
    return fromName;
  },

  async list(uid) {
    const snap = await getDocs(collection(getFirebase().db, "users", uid, "contacts"));
    return snap.docs.map((d) => ({ uid: d.id, name: String((d.data() as ContactDoc).contactName) }));
  },

  async remove(uid, contactUid) {
    await deleteDoc(doc(getFirebase().db, "users", uid, "contacts", contactUid));
  },
};
