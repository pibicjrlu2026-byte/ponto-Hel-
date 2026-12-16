import { FieldValue, Timestamp, type DocumentSnapshot, type Firestore } from "firebase-admin/firestore";
import type { AlertOrigin, Cancellation, CancellationReview, CancellationStore, Place } from "../cancellation.js";

/** Só o servidor lê e grava (as regras do Firestore negam o app). */
export const CANCELLATIONS = "alertCancellations";
const GRPC_ALREADY_EXISTS = 6;

const text = (v: unknown): string | null => (typeof v === "string" && v ? v : null);
const millis = (v: unknown): number | null => (v instanceof Timestamp ? v.toMillis() : null);
const placeOf = (d: { get(field: string): unknown }): Place | null => {
  const [lat, lng] = [d.get("lat"), d.get("lng")];
  return typeof lat === "number" && typeof lng === "number" ? { lat, lng } : null;
};

function toCancellation(d: DocumentSnapshot): Cancellation {
  const review = d.get("review");
  return {
    id: d.id,
    fromUid: text(d.get("fromUid")),
    pointName: text(d.get("pointName")),
    alertAt: millis(d.get("alertAt")),
    cancelledAt: millis(d.get("cancelledAt")) ?? 0,
    place: placeOf(d),
    address: text(d.get("address")),
    justification: text(d.get("justification")),
    declined: d.get("declined") === true,
    review: review === "forwarded" || review === "dismissed" ? review : "open",
  };
}

export class FirestoreCancellationStore implements CancellationStore {
  constructor(private readonly db: Firestore) {}

  private ref(id: string) {
    return this.db.doc(`${CANCELLATIONS}/${id}`);
  }

  /** A primeira leitura do trajeto é de onde o alerta saiu; o documento guarda só a última. */
  async originOf(alertIds: string[]): Promise<AlertOrigin> {
    const docs = await Promise.all(alertIds.map((id) => this.db.doc(`alerts/${id}`).get()));
    const toPoint = docs.find((d) => d.get("toType") === "company");
    const main = toPoint ?? docs[0];
    if (!main) return { place: null, alertAt: null, pointName: null };
    const first = (await this.db.collection(`alerts/${main.id}/locations`).orderBy("recordedAt", "asc").limit(1).get()).docs[0];
    const point = toPoint ? await this.db.doc(`points/${String(toPoint.get("toUid"))}`).get() : null;
    return { place: (first && placeOf(first)) ?? placeOf(main), alertAt: millis(main.get("createdAt")), pointName: text(point?.get("name")) };
  }

  async get(id: string): Promise<Cancellation | null> {
    const d = await this.ref(id).get();
    return d.exists ? toCancellation(d) : null;
  }

  async createIfAbsent({ id, place, alertAt, cancelledAt, ...fields }: Cancellation, expireAt: number): Promise<void> {
    const data = { ...fields, ...(place ?? {}), alertAt: alertAt === null ? null : Timestamp.fromMillis(alertAt), cancelledAt: Timestamp.fromMillis(cancelledAt), expireAt: Timestamp.fromMillis(expireAt) };
    await this.ref(id).create(data).catch((e: { code?: number }) => {
      if (e.code !== GRPC_ALREADY_EXISTS) throw e;
    });
  }

  async justify(id: string, justification: string, erasePlace: boolean): Promise<void> {
    await this.ref(id).update({ justification, ...(erasePlace ? { lat: FieldValue.delete(), lng: FieldValue.delete(), address: null } : {}) });
  }

  async decline(id: string): Promise<void> {
    await this.ref(id).update({ declined: true });
  }

  async saveAddress(id: string, address: string): Promise<void> {
    await this.ref(id).update({ address });
  }

  async review(id: string, review: CancellationReview, by: string, at: number): Promise<void> {
    await this.ref(id).update({ review, reviewedBy: by, reviewedAt: Timestamp.fromMillis(at) });
  }

  async recent(limit: number): Promise<Cancellation[]> {
    // Justificados ficam de fora: senão empurrariam para fora da lista quem precisa de atenção.
    const snap = await this.db.collection(CANCELLATIONS).where("justification", "==", null).get();
    return snap.docs.map(toCancellation).sort((a, b) => b.cancelledAt - a.cancelledAt).slice(0, limit);
  }
}
