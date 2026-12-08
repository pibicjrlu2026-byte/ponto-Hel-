import { FieldValue, Timestamp, type Firestore } from "firebase-admin/firestore";
import type { Fix } from "../../locations/fix.js";
import { toFixDocument } from "../../locations/infra/fixDocument.js";
import type { NewAlert } from "../alert.js";
import type { AlertRepository, AlertTrail } from "../ports.js";

/** Código gRPC ALREADY_EXISTS devolvido por `create()` quando o documento já existe. */
const GRPC_ALREADY_EXISTS = 6;
/** Teto de alertas lidos por pessoa ao procurar os abertos. */
const MAX_ALERTS_SCANNED = 200;

export class FirestoreAlertRepository implements AlertRepository, AlertTrail {
  constructor(private readonly db: Firestore) {}

  async createIfAbsent(alert: NewAlert): Promise<boolean> {
    // O nome da vítima só vai para contatos de confiança; o estabelecimento não precisa dele (issue #108).
    const { id, fromName, ...fields } = alert;
    const name = alert.toType === "contact" ? { fromName } : {};
    try {
      await this.db.doc(`alerts/${id}`).create({ ...fields, ...name, status: "open", source: "api", createdAt: FieldValue.serverTimestamp() });
      return true;
    } catch (e) {
      if ((e as { code?: number }).code === GRPC_ALREADY_EXISTS) return false;
      throw e;
    }
  }

  async openAlertIdsFrom(uid: string, sinceMs: number): Promise<string[]> {
    // Só igualdade na consulta (dispensa índice composto); a janela de tempo é filtrada aqui.
    const snap = await this.db.collection("alerts").where("fromUid", "==", uid).limit(MAX_ALERTS_SCANNED).get();
    return snap.docs
      .filter((d) => d.get("status") !== "closed" && ((d.get("createdAt") as Timestamp | undefined)?.toMillis() ?? 0) >= sinceMs)
      .map((d) => d.id);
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
