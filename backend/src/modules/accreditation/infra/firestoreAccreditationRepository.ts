import { FieldValue, Timestamp, type Firestore } from "firebase-admin/firestore";
import type { DecisionRecord, PointStatus } from "../decision.js";
import { changesFrom, readPointEdit, type PointChanges, type PointData } from "../pointEdit.js";
import type { AccreditationRepository, EditDecision, PointEditRepository, SaveOutcome } from "../ports.js";

const STATUSES: readonly string[] = ["pending", "liberado", "bloqueado"];

const millis = (v: unknown) => (v instanceof Timestamp ? v.toMillis() : null);
/** Vazio some do documento em vez de ficar como null. */
const toFields = (changes: PointChanges) => Object.fromEntries(Object.entries(changes).map(([key, value]) => [key, value ?? FieldValue.delete()]));

/** points/{uid}.status e points/{uid}/decisions/{autoId} (só inclusão, escrito pelo servidor). */
export class FirestoreAccreditationRepository implements AccreditationRepository, PointEditRepository {
  constructor(private readonly db: Firestore) {}

  async statusOf(pointId: string): Promise<PointStatus | null> {
    const doc = await this.db.doc(`points/${pointId}`).get();
    if (!doc.exists) return null;
    const status = doc.get("status");
    return STATUSES.includes(status) ? (status as PointStatus) : "pending";
  }

  async resubmit(pointId: string, at: number): Promise<boolean> {
    const ref = this.db.doc(`points/${pointId}`);
    return this.db.runTransaction(async (tx) => {
      const current = await tx.get(ref);
      if (current.get("status") !== "bloqueado") return false;
      tx.update(ref, { status: "pending", resubmittedAt: Timestamp.fromMillis(at) });
      return true;
    });
  }

  async saveDecision(record: DecisionRecord): Promise<void> {
    const { pointId, at, ...fields } = record;
    const point = this.db.doc(`points/${pointId}`);
    const [current, trainee] = await Promise.all([point.get(), this.db.doc(`points/${pointId}/trainees/${pointId}`).get()]);
    // Formação feita antes do cadastro: o ponto ganha o selo junto com a decisão.
    const seal = !current.get("training") && trainee.exists ? { training: { ...trainee.data(), dueAt: null } } : {};
    const batch = this.db.batch();
    batch.update(point, { status: record.status, resubmittedAt: FieldValue.delete(), ...seal });
    batch.create(this.db.collection(`points/${pointId}/decisions`).doc(), { ...fields, at: Timestamp.fromMillis(at) });
    await batch.commit();
  }

  async saveOwn(uid: string, data: PointData, at: number, territory: string): Promise<SaveOutcome | null> {
    const ref = this.db.doc(`points/${uid}`);
    const userRef = this.db.doc(`users/${uid}`);
    return this.db.runTransaction(async (tx) => {
      const [current, user] = await Promise.all([tx.get(ref), tx.get(userRef)]);
      if (!user.exists || user.get("role") !== "company") return null;
      const status = current.get("status");
      if (status === "liberado") {
        const changes = changesFrom(current.data() ?? {}, data);
        const changed = Object.keys(changes).length > 0;
        // Voltou tudo ao que está no mapa: o pedido anterior perde o sentido.
        tx.update(ref, { pendingEdit: changed ? { changes, requestedAt: Timestamp.fromMillis(at) } : FieldValue.delete() });
        return changed ? "review" : "unchanged";
      }
      // Conta e ponto têm o mesmo nome.
      tx.update(userRef, { name: data.name });
      if (!STATUSES.includes(status)) {
        const filled = Object.fromEntries(Object.entries(data).filter(([, value]) => value !== null));
        tx.set(ref, { ...filled, territory, status: "pending", createdAt: Timestamp.fromMillis(at) }, { merge: true });
        return "created";
      }
      const blocked = status === "bloqueado";
      tx.update(ref, { ...toFields(data), pendingEdit: FieldValue.delete(), ...(blocked ? { status: "pending", resubmittedAt: Timestamp.fromMillis(at) } : {}) });
      return blocked ? "resubmitted" : "updated";
    });
  }

  async decideEdit({ pointId, approved, requestedAt, at, ...by }: EditDecision) {
    const ref = this.db.doc(`points/${pointId}`);
    return this.db.runTransaction(async (tx) => {
      const current = await tx.get(ref);
      if (!current.exists) return "point_not_found" as const;
      const edit = readPointEdit(current.get("pendingEdit"), millis);
      if (current.get("status") !== "liberado" || edit?.requestedAt !== requestedAt) return "edit_changed" as const;
      tx.update(ref, { ...(approved ? toFields(edit.changes) : {}), pendingEdit: FieldValue.delete() });
      if (approved && edit.changes.name) tx.update(this.db.doc(`users/${pointId}`), { name: edit.changes.name });
      tx.create(this.db.collection(`points/${pointId}/decisions`).doc(), {
        status: "liberado",
        previousStatus: "liberado",
        criteria: [],
        edit: approved ? "approved" : "rejected",
        fields: Object.keys(edit.changes),
        ...by,
        at: Timestamp.fromMillis(at),
      });
      return "done" as const;
    });
  }
}
