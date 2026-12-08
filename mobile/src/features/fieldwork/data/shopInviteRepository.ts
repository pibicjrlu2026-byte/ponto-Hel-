import { doc, getDoc, serverTimestamp, Timestamp, updateDoc } from "firebase/firestore";
import { getFirebase } from "@/shared/firebase/client";
import { ShopInviteError, type ShopInvite } from "../domain/shopInvite";

/** Lado do estabelecimento: usa o código recebido da equipe de campo. */
export interface ShopInviteRepository {
  claim(code: string, uid: string): Promise<ShopInvite>;
}

type InviteDoc = { mappedShopId: string; shopName?: string; activity?: string; expiresAt: Timestamp; usedBy?: string };

export const firestoreShopInviteRepository: ShopInviteRepository = {
  async claim(code, uid) {
    const { db } = getFirebase();
    const ref = doc(db, "shopInvites", code);
    const snap = await getDoc(ref);
    if (!snap.exists()) throw new ShopInviteError("Código não encontrado.");
    const invite = snap.data() as InviteDoc;
    if (invite.usedBy && invite.usedBy !== uid) throw new ShopInviteError("Este código já foi usado.");
    if (!invite.usedBy) {
      if (invite.expiresAt.toMillis() <= Date.now()) throw new ShopInviteError("Código vencido. Peça outro à equipe.");
      await updateDoc(ref, { usedBy: uid, usedAt: serverTimestamp() });
    }
    // Liga o ponto ao registro do mapeamento; se já estiver ligado, segue.
    await updateDoc(doc(db, "mappedShops", invite.mappedShopId), { pointUid: uid }).catch(() => undefined);
    return { mappedShopId: invite.mappedShopId, shopName: invite.shopName ?? null, activity: invite.activity ?? null };
  },
};
