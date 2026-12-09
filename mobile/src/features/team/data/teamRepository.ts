import { collection, doc, getDoc, getDocs, query, serverTimestamp, setDoc, Timestamp, where, type WithFieldValue } from "firebase/firestore";
import { INVITE_CLOCK_MARGIN_MS, INVITE_CODE_LENGTH, INVITE_TTL_MS, InviteError, normalizeInviteCode, randomInviteCode } from "@/features/contacts/domain/invite";
import { apiRequest } from "@/shared/api/client";
import { randomBytes } from "@/shared/crypto";
import { markAlertReceiver } from "@/features/notifications/data/alertChannels";
import { getFirebase } from "@/shared/firebase/client";
import { checkStaffInvite, sortByName, type Membership, type StaffDoc, type StaffInviteDoc, type StaffMember } from "../domain/team";

export interface TeamRepository {
  /** Convite da dona para alguém da equipe (issue #111). Vale 48 h. */
  createInvite(pointUid: string, pointName: string): Promise<string>;
  /** Quem trabalha no ponto aceita; devolve o nome do ponto. */
  acceptInvite(code: string, myUid: string, myName: string): Promise<string>;
  listStaff(pointUid: string): Promise<StaffMember[]>;
  /** Ponto em que a pessoa trabalha, ou null. */
  membership(uid: string): Promise<Membership | null>;
  /** Remove da equipe pela API (a dona remove ou a pessoa sai); o selo é recalculado. */
  remove(staffUid: string): Promise<void>;
}

type InviteData = Omit<StaffInviteDoc, "createdAt" | "expiresAt"> & { expiresAt: Timestamp };

export const firestoreTeamRepository: TeamRepository = {
  async createInvite(pointUid, pointName) {
    const code = randomInviteCode(randomBytes(INVITE_CODE_LENGTH));
    const invite: WithFieldValue<StaffInviteDoc> = {
      pointUid,
      pointName,
      createdAt: serverTimestamp(),
      expiresAt: Timestamp.fromMillis(Date.now() + INVITE_TTL_MS - INVITE_CLOCK_MARGIN_MS),
    };
    await setDoc(doc(getFirebase().db, "staffInvites", code), invite);
    return code;
  },

  async acceptInvite(code, myUid, myName) {
    const { db } = getFirebase();
    const normalized = normalizeInviteCode(code);
    const snap = await getDoc(doc(db, "staffInvites", normalized));
    const data = snap.exists() ? (snap.data() as InviteData) : null;
    const invite = checkStaffInvite(data && { ...data, createdAt: new Date(), expiresAt: data.expiresAt.toDate() }, myUid, Date.now());
    const staff: WithFieldValue<StaffDoc> = { pointUid: invite.pointUid, name: myName, inviteCode: normalized, createdAt: serverTimestamp() };
    try {
      await setDoc(doc(db, "staff", myUid), staff);
    } catch {
      throw new InviteError("Não foi possível entrar. Se você já está em outra equipe, saia dela antes.");
    }
    // Agora este aparelho recebe alertas do ponto: cria os canais de aviso (issue #142).
    void markAlertReceiver();
    return invite.pointName;
  },

  async listStaff(pointUid) {
    const snap = await getDocs(query(collection(getFirebase().db, "staff"), where("pointUid", "==", pointUid)));
    return sortByName(snap.docs.map((d) => ({ uid: d.id, name: String((d.data() as StaffDoc).name) })));
  },

  async membership(uid) {
    const { db } = getFirebase();
    const staff = await getDoc(doc(db, "staff", uid));
    if (!staff.exists()) return null;
    const { pointUid } = staff.data() as StaffDoc;
    const point = await getDoc(doc(db, "points", pointUid)).catch(() => null);
    return { pointUid, pointName: point?.exists() ? String(point.data().name) : "Ponto de acolhimento" };
  },

  async remove(staffUid) {
    await apiRequest("/api/team/remove", { method: "POST", auth: true, body: { staffUid } });
  },
};
