import { Timestamp, type Firestore } from "firebase-admin/firestore";
import { isPersistedPoint, type ExternalGeoProvider, type InternalPointRepository, type PointPatch } from "../pointAdmin.js";

export class FirestoreInternalPointRepository implements InternalPointRepository {
  constructor(private readonly db: Firestore) {}

  async find(id: string) {
    const data = (await this.db.doc(`points/${id}`).get()).data();
    return isPersistedPoint(data) ? { source: "database" as const, id, name: String(data!.name) } : null;
  }

  async update(id: string, patch: PointPatch, by: { uid: string; at: number }) {
    const ref = this.db.doc(`points/${id}`);
    const accountRef = this.db.doc(`users/${id}`);
    return this.db.runTransaction(async (tx) => {
      const [point, account] = await Promise.all([tx.get(ref), tx.get(accountRef)]);
      if (!isPersistedPoint(point.data())) return false;
      tx.update(ref, patch);
      // Conta e ponto têm o mesmo nome.
      if (patch.name !== undefined && account.exists && account.get("role") === "company") tx.update(accountRef, { name: patch.name });
      tx.create(this.db.collection("adminAudit").doc(), { actorUid: by.uid, targetUid: id, action: "point-update", fields: Object.keys(patch).map((k) => `point.${k}`), at: Timestamp.fromMillis(by.at) });
      return true;
    });
  }
}

/** Lugares mapeados pela equipe (mappedShops) que ainda não viraram ponto. */
export class MappedPlacesProvider implements ExternalGeoProvider {
  constructor(private readonly db: Firestore) {}

  async find(id: string) {
    const doc = await this.db.doc(`mappedShops/${id}`).get();
    return doc.exists ? { source: "geographic" as const, id, name: String(doc.get("shopName") ?? "") } : null;
  }
}
