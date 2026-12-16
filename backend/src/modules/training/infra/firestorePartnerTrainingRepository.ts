import { Timestamp, type Firestore } from "firebase-admin/firestore";
import { MAIN_PROTOCOL_ID, MAIN_PROTOCOL_NAME, type Completion } from "../completions.js";
import type { PartnerPoint, PartnerTrainingRepository, Trainee } from "../ports.js";
import { parsePersonTraining, parsePointTraining, type PersonTraining, type PointTraining } from "../status.js";

const sealDoc = (t: PointTraining) => ({ ...personDoc(t), dueAt: t.dueAt === null ? null : Timestamp.fromMillis(t.dueAt) });
const personDoc = (t: PersonTraining) => ({ version: t.version, completedAt: Timestamp.fromMillis(t.completedAt), score: t.score });
const completionDoc = (c: Completion) => ({ ...personDoc(c), protocolId: c.protocolId, name: c.name });
/** Um documento por protocolo e versão: concluir de novo cai no mesmo id. */
const completionId = (c: Completion) => `${c.protocolId}-v${c.version}`;
const legacyCompletion = (t: PersonTraining): Completion => ({ ...t, protocolId: MAIN_PROTOCOL_ID, name: MAIN_PROTOCOL_NAME });
/** Escritas por lote do Firestore. */
const BATCH_SIZE = 400;

/**
 * points/{uid}.training: selo do ponto, de que o mapa depende.
 * points/{uid}/trainings/{protocolo-vN}: histórico, só de inclusão.
 * points/{uid}/trainees/{uid}: última conclusão do protocolo principal (relatórios e apps antigos).
 *
 * Legado: conclusão anterior ao histórico vem de trainees; sem nenhum registro
 * em trainees, o próprio selo conta como formação da dona (issue #182). Ela
 * passa para o histórico na primeira conclusão nova.
 *
 * Antes do cadastro do ponto: a conta já pode fazer a formação; o selo vem
 * quando o ponto existir (TrainingSeal).
 */
export class FirestorePartnerTrainingRepository implements PartnerTrainingRepository {
  constructor(private readonly db: Firestore) {}

  async findTrainee(uid: string): Promise<Trainee | null> {
    const [doc, history] = await Promise.all([this.db.doc(`points/${uid}`).get(), this.db.collection(`points/${uid}/trainings`).get()]);
    if (!doc.exists && !(await this.isCompany(uid))) return null;
    const point: PartnerPoint = { uid, exists: doc.exists, training: doc.exists ? parsePointTraining(doc.get("training")) : null };
    const completions = history.docs.flatMap((d): Completion[] => {
      const t = parsePersonTraining(d.data());
      return t ? [{ ...t, protocolId: String(d.get("protocolId")), name: String(d.get("name") ?? "") }] : [];
    });
    const legacy = await this.legacy(point, completions.length > 0);
    if (legacy && !completions.some((c) => completionId(c) === completionId(legacy))) completions.push(legacy);
    return { personUid: uid, role: "owner", point, completions };
  }

  async saveCompletion(uid: string, completion: Completion, seal: PointTraining | null): Promise<boolean> {
    const trainee = await this.findTrainee(uid);
    const point = this.db.doc(`points/${uid}`);
    const entry = (c: Completion) => this.db.doc(`points/${uid}/trainings/${completionId(c)}`);
    return this.db.runTransaction(async (tx) => {
      const [current, existing] = await Promise.all([tx.get(point), tx.get(entry(completion))]);
      if (existing.exists) return false;
      // Guarda também as conclusões de antes do histórico, que o selo e trainees iam sobrescrever.
      for (const c of [...(trainee?.completions ?? []), completion]) tx.set(entry(c), completionDoc(c));
      if (completion.protocolId === MAIN_PROTOCOL_ID) tx.set(this.db.doc(`points/${uid}/trainees/${uid}`), personDoc(completion));
      if (current.exists && seal) tx.update(point, { training: sealDoc(seal) });
      return true;
    });
  }

  async listSealed(): Promise<PartnerPoint[]> {
    const snap = await this.db.collection("points").where("training.version", ">", 0).get();
    return snap.docs.map((d) => ({ uid: d.id, exists: true, training: parsePointTraining(d.get("training")) }));
  }

  async saveSeal(uid: string, seal: PointTraining): Promise<void> {
    await this.db.doc(`points/${uid}`).update({ training: sealDoc(seal) });
  }

  async startGrace(uids: readonly string[], dueAt: number): Promise<void> {
    for (let i = 0; i < uids.length; i += BATCH_SIZE) {
      const batch = this.db.batch();
      for (const uid of uids.slice(i, i + BATCH_SIZE)) batch.update(this.db.doc(`points/${uid}`), { "training.dueAt": Timestamp.fromMillis(dueAt) });
      await batch.commit();
    }
  }

  private async isCompany(uid: string): Promise<boolean> {
    return (await this.db.doc(`users/${uid}`).get()).get("role") === "company";
  }

  private async legacy(point: PartnerPoint, hasHistory: boolean): Promise<Completion | null> {
    const own = parsePersonTraining((await this.db.doc(`points/${point.uid}/trainees/${point.uid}`).get()).data());
    if (own) return legacyCompletion(own);
    if (hasHistory || !point.training) return null;
    const any = await this.db.collection(`points/${point.uid}/trainees`).limit(1).get();
    const seal = parsePersonTraining(point.training);
    return any.docs.length === 0 && seal ? legacyCompletion(seal) : null;
  }
}
