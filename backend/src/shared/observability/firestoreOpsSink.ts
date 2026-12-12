import type { Firestore } from "firebase-admin/firestore";
import { OPS_RETENTION_MS, type OpsEvent, type OpsSink } from "./opsLog.js";

/** opsEvents/{auto}: só a API escreve e lê (as regras negam o app). expireAt para a limpeza diária. */
export class FirestoreOpsSink implements OpsSink {
  constructor(private readonly db: Firestore) {}

  async record(event: OpsEvent): Promise<void> {
    await this.db.collection("opsEvents").add({ ...event, at: new Date(event.at), expireAt: new Date(event.at + OPS_RETENTION_MS) });
  }

  async recent(limit: number): Promise<OpsEvent[]> {
    const snap = await this.db.collection("opsEvents").orderBy("at", "desc").limit(limit).get();
    return snap.docs.map((d) => {
      const x = d.data();
      return {
        at: x.at?.toMillis?.() ?? 0,
        level: x.level,
        source: x.source ?? "api",
        route: x.route ?? "?",
        method: x.method ?? "?",
        status: x.status ?? 0,
        durationMs: x.durationMs ?? 0,
        requestId: x.requestId ?? "",
        message: x.message ?? null,
      } as OpsEvent;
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
