import type { DocumentSnapshot, Firestore } from "firebase-admin/firestore";

/**
 * Quem enviou cada alerta (issue #149): alertSenders/{alertId} = { fromUid, toType, createdAt }.
 * Só o servidor e a própria remetente leem; o ponto vê o alerta sem nada que
 * ligue dois pedidos da mesma mulher.
 */
export const SENDERS = "alertSenders";

/** Teto de alertas lidos por pessoa ao procurar os dela. */
export const MAX_ALERTS_SCANNED = 200;

/** Lote de exclusão abaixo do limite de 500 operações do Firestore. */
const DELETE_BATCH = 400;

/**
 * Alertas enviados pela pessoa: os do índice alertSenders e os antigos, que
 * ainda têm fromUid no próprio documento. Só igualdade nas consultas (dispensa índice composto).
 */
export async function sentAlertDocs(db: Firestore, uid: string): Promise<DocumentSnapshot[]> {
  const [indexed, legacy] = await Promise.all([
    db.collection(SENDERS).where("fromUid", "==", uid).limit(MAX_ALERTS_SCANNED).get(),
    db.collection("alerts").where("fromUid", "==", uid).limit(MAX_ALERTS_SCANNED).get(),
  ]);
  const byId = new Map<string, DocumentSnapshot>(legacy.docs.map((d) => [d.id, d]));
  const missing = indexed.docs.map((d) => d.id).filter((id) => !byId.has(id));
  const fetched = await Promise.all(missing.map((id) => db.doc(`alerts/${id}`).get()));
  for (const snap of fetched) if (snap.exists) byId.set(snap.id, snap);
  return [...byId.values()];
}

/** Apaga o trajeto (alerts/{id}/locations). Devolve quantas leituras apagou. */
export async function deleteTrack(db: Firestore, alertId: string): Promise<number> {
  let deleted = 0;
  for (;;) {
    const snap = await db.collection(`alerts/${alertId}/locations`).limit(DELETE_BATCH).get();
    if (snap.docs.length === 0) break;
    const batch = db.batch();
    for (const d of snap.docs) batch.delete(d.ref);
    await batch.commit();
    deleted += snap.docs.length;
    if (snap.docs.length < DELETE_BATCH) break;
  }
  return deleted;
}
