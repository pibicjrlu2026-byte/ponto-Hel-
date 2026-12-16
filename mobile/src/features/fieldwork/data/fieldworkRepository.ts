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
import { randomBytes } from "@/shared/crypto";
import { getFirebase } from "@/shared/firebase/client";
import { randomInviteCode, SHOP_INVITE_TTL_MS } from "../domain/shopInvite";
import { labelOf, SHOP_TYPES, type MappedShop, type QueuedVisit } from "../domain/visit";
import type { VisitSender } from "../useCases/syncVisits";
import { currentTerritory } from "@/shared/config/territory";

export type ResearcherStatus = "none" | "requested" | "researcher";
/** O mínimo para gerar o convite de um ponto validado. */
export type InviteShop = Pick<MappedShop, "id" | "shopName" | "shopType">;
export type Person = { uid: string; name: string };

const LIST_LIMIT = 100;
const INVITE_ATTEMPTS = 3;

/** Coleta em campo no Firestore. As regras conferem quem pode cada ação. */
export interface FieldworkRepository extends VisitSender {
  status(uid: string): Promise<ResearcherStatus>;
  requestAccess(person: Person, school: string): Promise<void>;
  list(): Promise<MappedShop[]>;
  validate(id: string, approved: boolean, by: Person): Promise<void>;
  /** Cria o convite e devolve o código para passar ao comércio. */
  createInvite(shop: InviteShop, by: Person): Promise<string>;
  /** O código existe, não venceu e ninguém usou. */
  inviteUsable(code: string): Promise<boolean>;
}

const db = () => getFirebase().db;

function toMappedShop(id: string, data: Record<string, unknown>): MappedShop {
  const { visitedAt, createdAt: _createdAt, validatedAt: _validatedAt, inviteEmailSentAt, ...rest } = data;
  const ms = visitedAt instanceof Timestamp ? visitedAt.toMillis() : 0;
  return { ...(rest as Omit<MappedShop, "id" | "visitedAtMs">), id, visitedAtMs: ms, inviteEmailSent: inviteEmailSentAt != null };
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

  async inviteUsable(code) {
    const invite = await getDoc(doc(db(), "shopInvites", code));
    const expiresAt = invite.get("expiresAt");
    return invite.exists() && !invite.get("usedBy") && expiresAt instanceof Timestamp && expiresAt.toMillis() > Date.now();
  },

  async createInvite(shop, by) {
    // Código repetido vira "atualização" e as regras recusam; tenta outro.
    for (let attempt = 0; attempt < INVITE_ATTEMPTS; attempt++) {
      const code = randomInviteCode(randomBytes(8));
      try {
        await setDoc(doc(db(), "shopInvites", code), {
          mappedShopId: shop.id,
          ...(shop.shopName ? { shopName: shop.shopName } : {}),
          activity: labelOf(SHOP_TYPES, shop.shopType),
          createdBy: by.uid,
          createdAt: serverTimestamp(),
          expiresAt: Timestamp.fromMillis(Date.now() + SHOP_INVITE_TTL_MS),
        });
      } catch (e) {
        if (attempt === INVITE_ATTEMPTS - 1) throw e;
        continue;
      }
      await updateDoc(doc(db(), "mappedShops", shop.id), { inviteCode: code });
      return code;
    }
    throw new Error("Sem código");
  },
};
