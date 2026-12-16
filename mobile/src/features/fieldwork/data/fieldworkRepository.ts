import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from "firebase/firestore";
import { getFirebase } from "@/shared/firebase/client";
import { type MappedShop, type QueuedVisit } from "../domain/visit";
import type { VisitSender } from "../useCases/syncVisits";
import { currentTerritory } from "@/shared/config/territory";

export type ResearcherStatus = "none" | "requested" | "researcher";
export type Person = { uid: string; name: string };

const LIST_LIMIT = 100;

/** Coleta em campo no Firestore. As regras conferem quem pode cada ação. */
export interface FieldworkRepository extends VisitSender {
  status(uid: string): Promise<ResearcherStatus>;
  requestAccess(person: Person, school: string): Promise<void>;
  list(): Promise<MappedShop[]>;
  validate(id: string, approved: boolean, by: Person): Promise<void>;
}

const db = () => getFirebase().db;

function toMappedShop(id: string, data: Record<string, unknown>): MappedShop {
  const { visitedAt, createdAt: _createdAt, validatedAt: _validatedAt, inviteEmailSentAt: _invite, inviteCode: _code, ...rest } = data;
  const ms = visitedAt instanceof Timestamp ? visitedAt.toMillis() : 0;
  return { ...(rest as Omit<MappedShop, "id" | "visitedAtMs">), id, visitedAtMs: ms };
}

export const firestoreFieldworkRepository: FieldworkRepository = {
  async status(uid) {
    const [role, request] = await Promise.all([
      getDoc(doc(db(), "researchers", uid)),
      getDoc(doc(db(), "researcherRequests", uid)).catch(() => null),
    ]);
    if (role.exists()) return "researcher";
    return request?.exists() ? "requested" : "none";
  },

  async requestAccess(person, school) {
    const trimmed = school.trim().slice(0, 80);
    await setDoc(doc(db(), "researcherRequests", person.uid), {
      name: person.name.trim().slice(0, 80),
      ...(trimmed ? { school: trimmed } : {}),
      createdAt: serverTimestamp(),
    });
  },

  async list() {
    const snap = await getDocs(query(collection(db(), "mappedShops"), orderBy("createdAt", "desc"), limit(LIST_LIMIT)));
    return snap.docs.map((d) => toMappedShop(d.id, d.data()));
  },

  async create({ id, data }) {
    const { visitedAtMs, ...rest } = data;
    await setDoc(doc(db(), "mappedShops", id), {
      ...rest,
      visitedAt: Timestamp.fromMillis(visitedAtMs),
      territory: currentTerritory().id,
      status: "pending",
      createdAt: serverTimestamp(),
    });
  },

  async exists(id) {
    return (await getDoc(doc(db(), "mappedShops", id))).exists();
  },

  async validate(id, approved, by) {
    await updateDoc(doc(db(), "mappedShops", id), {
      status: approved ? "validated" : "rejected",
      validatedBy: by.uid,
      validatedByName: by.name.trim().slice(0, 80),
      validatedAt: serverTimestamp(),
    });
  },
};
