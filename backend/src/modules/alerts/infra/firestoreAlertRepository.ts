import { FieldValue, Timestamp, type Firestore } from "firebase-admin/firestore";
import type { Fix } from "../../locations/fix.js";
import { toFixDocument } from "../../locations/infra/fixDocument.js";
import type { NewAlert } from "../alert.js";
import type { SentAlertRecord, ServiceRating } from "../history.js";
import type { AlertRepository, AlertTrail, SenderAlerts, SentAlertHistory } from "../ports.js";
import { deleteTrack, SENDERS, sentAlertDocs } from "./sentAlerts.js";

/** Código gRPC ALREADY_EXISTS devolvido por `create()` quando o documento já existe. */
const GRPC_ALREADY_EXISTS = 6;

/** Avaliação do atendimento (issue #185): um documento por alerta, sem o uid de quem avaliou. */
export const RATING_DOC = "ratings/sender";

const text = (v: unknown): string | null => (typeof v === "string" ? v : null);

function toRating(data: Record<string, unknown> | undefined): ServiceRating | null {
  return data && typeof data.rating === "number" ? { rating: data.rating, comment: text(data.comment) } : null;
}

export class FirestoreAlertRepository implements AlertRepository, AlertTrail, SenderAlerts, SentAlertHistory {
  constructor(private readonly db: Firestore) {}

  /**
   * O alerta para o ponto não leva nome nem uid de quem pediu (issues #108 e #149):
   * a ligação fica em alertSenders, que o ponto não lê. O contato de confiança
   * continua recebendo o nome. Os dois documentos nascem juntos no mesmo lote.
   */
  async createIfAbsent(alert: NewAlert): Promise<boolean> {
    const { id, fromName, fromUid, ...fields } = alert;
    const sender = alert.toType === "contact" ? { fromUid, fromName } : {};
    const batch = this.db.batch();
    batch.create(this.db.doc(`alerts/${id}`), { ...fields, ...sender, status: "open", source: "api", createdAt: FieldValue.serverTimestamp() });
    batch.create(this.db.doc(`${SENDERS}/${id}`), { fromUid, toType: alert.toType, createdAt: FieldValue.serverTimestamp() });
    try {
      await batch.commit();
      return true;
    } catch (e) {
      if ((e as { code?: number }).code === GRPC_ALREADY_EXISTS) return false;
      throw e;
    }
  }

  async openAlertIdsFrom(uid: string, sinceMs: number): Promise<string[]> {
    return (await sentAlertDocs(this.db, uid))
      .filter((d) => d.get("status") !== "closed" && ((d.get("createdAt") as Timestamp | undefined)?.toMillis() ?? 0) >= sinceMs)
      .map((d) => d.id);
  }

  /**
   * Ela encerrou o alerta (issue #146): some a posição do documento e o trajeto
   * é apagado. O ponto continua vendo que houve um pedido, sem onde ela estava.
   */
  async closeBySender(alertId: string, cancelled: boolean): Promise<void> {
    await this.db.doc(`alerts/${alertId}`).update({
      status: "closed",
      closedBy: "sender",
      ...(cancelled ? { cancelled: true } : {}),
      closedAt: FieldValue.serverTimestamp(),
      lat: FieldValue.delete(),
      lng: FieldValue.delete(),
      locationAt: FieldValue.delete(),
    });
    await deleteTrack(this.db, alertId);
  }

  async sentAlerts(uid: string): Promise<SentAlertRecord[]> {
    const docs = (await sentAlertDocs(this.db, uid)).filter((d) => d.get("anonymized") !== true);
    return Promise.all(
      docs.map(async (d): Promise<SentAlertRecord> => {
        const toType = d.get("toType") === "contact" ? "contact" : "company";
        const rating = toType === "company" ? toRating((await this.db.doc(`alerts/${d.id}/${RATING_DOC}`).get()).data()) : null;
        return {
          id: d.id,
          toType,
          toUid: text(d.get("toUid")) ?? "",
          status: text(d.get("status")) ?? "open",
          createdAtMs: (d.get("createdAt") as Timestamp | undefined)?.toMillis?.() ?? null,
          closedBySender: d.get("closedBy") === "sender",
          cancelled: d.get("cancelled") === true,
          outcomeType: text(d.get("outcomeType")),
          rating,
        };
      }),
    );
  }

  async appendLocations(alertId: string, fixes: Fix[]): Promise<void> {
    const batch = this.db.batch();
    const track = this.db.collection(`alerts/${alertId}/locations`);
    for (const fix of fixes) batch.create(track.doc(), { ...toFixDocument(fix), receivedAt: FieldValue.serverTimestamp() });
    const last = fixes.at(-1);
    if (last) batch.update(this.db.doc(`alerts/${alertId}`), { lat: last.lat, lng: last.lng, locationAt: Timestamp.fromMillis(last.recordedAt) });
    await batch.commit();
  }
}
