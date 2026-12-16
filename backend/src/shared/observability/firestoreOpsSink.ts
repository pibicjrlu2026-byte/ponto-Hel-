import type { Firestore } from "firebase-admin/firestore";
import { OPS_RETENTION_MS, type OpsEvent, type OpsProfile, type OpsReviewStatus, type OpsReviewStore, type OpsSink } from "./opsLog.js";

/** opsEvents/{auto}: só a API escreve e lê (as regras negam o app). expireAt para a limpeza diária. */
export class FirestoreOpsSink implements OpsSink, OpsReviewStore {
  constructor(private readonly db: Firestore) {}

  async record(event: OpsEvent): Promise<void> {
    const ref = this.db.collection("opsEvents").doc();
    await ref.set({ ...event, ...(await this.actor(event.actorUid ?? null)), at: new Date(event.at), reviewStatus: "open", reviewedBy: null, reviewedAt: null, expireAt: new Date(event.at + OPS_RETENTION_MS) });
  }

  async recent(limit: number): Promise<OpsEvent[]> {
    const snap = await this.db.collection("opsEvents").orderBy("at", "desc").limit(limit).get();
    const names = await this.names(snap.docs.flatMap((d) => [d.get("actorUid"), d.get("reviewedBy")]));
    return snap.docs.map((d) => {
      const x = d.data();
      return {
        id: d.id,
        at: x.at?.toMillis?.() ?? 0,
        level: x.level,
        source: x.source ?? "api",
        route: x.route ?? "?",
        method: x.method ?? "?",
        status: x.status ?? 0,
        durationMs: x.durationMs ?? 0,
        requestId: x.requestId ?? "",
        message: x.message ?? null,
        actorUid: x.actorUid ?? null,
        // Sem valor: evento de antes da auditoria. null: chamada sem login.
        actorProfile: x.actorProfile,
        actorName: names.get(x.actorUid) ?? null,
        device: x.device ?? null,
        place: x.place ?? null,
        fields: x.fields,
        reviewStatus: x.reviewStatus ?? "open",
        reviewedBy: x.reviewedBy ?? null,
        reviewedAt: x.reviewedAt?.toMillis?.() ?? null,
        reviewerName: names.get(x.reviewedBy) ?? null,
      } as OpsEvent;
    });
  }

  /** Da usuária fica só o tipo de conta: o registro não pode dizer quem pediu ajuda. */
  private async actor(uid: string | null): Promise<{ actorUid: string | null; actorProfile: OpsProfile | null }> {
    if (!uid) return { actorUid: null, actorProfile: null };
    const [admin, researcher, user] = await this.db.getAll(this.db.doc(`admins/${uid}`), this.db.doc(`researchers/${uid}`), this.db.doc(`users/${uid}`));
    const actorProfile = admin?.exists ? "admin" : researcher?.exists ? "researcher" : user?.get("role") === "company" ? "company" : "user";
    return { actorUid: actorProfile === "user" ? null : uid, actorProfile };
  }

  private async names(uids: unknown[]): Promise<Map<unknown, string>> {
    const unique = [...new Set(uids)].filter((u): u is string => typeof u === "string" && u !== "");
    if (unique.length === 0) return new Map();
    const docs = await this.db.getAll(...unique.map((u) => this.db.doc(`users/${u}`)));
    return new Map(docs.flatMap((d) => (typeof d.get("name") === "string" ? [[d.id, d.get("name") as string]] : [])));
  }

  async updateReview(id: string, status: OpsReviewStatus, reviewerUid: string, at: number): Promise<boolean> {
    const ref = this.db.doc(`opsEvents/${id}`);
    return this.db.runTransaction(async (transaction) => {
      const event = await transaction.get(ref);
      if (!event.exists) return false;
      transaction.update(ref, { reviewStatus: status, reviewedBy: reviewerUid, reviewedAt: new Date(at) });
      return true;
    });
  }

  /** Apaga o que passou de 30 dias (rotina diária de retenção). */
  async purgeExpired(now: Date, batchSize = 400): Promise<number> {
    let total = 0;
    for (;;) {
      const snap = await this.db.collection("opsEvents").where("expireAt", "<", now).limit(batchSize).get();
      if (snap.empty) return total;
      const batch = this.db.batch();
      snap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
      total += snap.size;
      if (snap.size < batchSize) return total;
    }
  }
}
