import { collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, Timestamp } from "firebase/firestore";
import { getFirebase } from "@/data/firebase";
import { INVITE_TTL_MS, randomInviteCode } from "@/domain/invite";


/** Convite de uso único para alguém virar contato de confiança (issue #40). */
export async function createInvite(uid: string, name: string, randomBytes: Uint8Array): Promise<string> {
  const { db } = getFirebase();
  const code = randomInviteCode(randomBytes);
  await setDoc(doc(db, "invites", code), {
    fromUid: uid,
    fromName: name,
    createdAt: serverTimestamp(),
    expiresAt: Timestamp.fromMillis(Date.now() + INVITE_TTL_MS - 60_000),
  });
  return code;
}

/** Quem recebeu o código aceita e passa a receber os alertas de quem convidou. */
export async function acceptInvite(code: string, myUid: string, myName: string): Promise<string> {
  const { db } = getFirebase();
  const normalized = code.trim().toUpperCase();
  const invite = await getDoc(doc(db, "invites", normalized));
  if (!invite.exists()) throw new Error("Código inválido.");
  const { fromUid, fromName } = invite.data() as { fromUid: string; fromName: string };
  if (fromUid === myUid) throw new Error("Esse código é seu. Envie para a pessoa de confiança.");
  await setDoc(doc(db, "users", fromUid, "contacts", myUid), {
    contactName: myName,
    inviteCode: normalized,
    createdAt: serverTimestamp(),
  });
  return fromName;
}

export type Contact = { uid: string; name: string };

export async function listContacts(uid: string): Promise<Contact[]> {
  const snap = await getDocs(collection(getFirebase().db, "users", uid, "contacts"));
  return snap.docs.map((d) => ({ uid: d.id, name: String(d.data().contactName) }));
}

export async function removeContact(uid: string, contactUid: string): Promise<void> {
  await deleteDoc(doc(getFirebase().db, "users", uid, "contacts", contactUid));
}
