import { Timestamp, type Firestore } from "firebase-admin/firestore";
import type { PartnerPoint, PartnerTrainingRepository, Trainee } from "../ports.js";
import { parsePersonTraining, parsePointTraining, type PersonTraining, type PointTraining } from "../status.js";

const timestampOrNull = (ms: number | null) => (ms === null ? null : Timestamp.fromMillis(ms));

const pointTrainingDoc = (t: PointTraining) => ({
  version: t.version,
  completedAt: Timestamp.fromMillis(t.completedAt),
  score: t.score,
  dueAt: timestampOrNull(t.dueAt),
});

const personDoc = (t: PersonTraining) => ({ version: t.version, completedAt: Timestamp.fromMillis(t.completedAt), score: t.score });

/**
 * points/{uid}.training: selo do ponto. points/{uid}/trainees/{uid}: conclusão
 * da conta do ponto. O selo depende só da conta dona do ponto (issue #182).
 *
 * Legado: pontos antigos não têm registro em trainees; o selo conta como
 * formação da dona.
 *
 * Antes do cadastro do ponto: a conta de estabelecimento já pode fazer a
 * formação. A conclusão fica em points/{uid}/trainees/{uid} e vira o selo
 * quando o ponto existir (na leitura seguinte ou na decisão da equipe).
 */
export class FirestorePartnerTrainingRepository implements PartnerTrainingRepository {
  constructor(private readonly db: Firestore) {}

  async findTrainee(uid: string): Promise<Trainee | null> {
    const own = await this.find(uid);
    if (!own) {
      if (!(await this.isCompany(uid))) return null;
      const personal = await this.personal(uid, uid);
      return { personUid: uid, role: "owner", point: { uid, training: personal && { ...personal, dueAt: null } }, personal };
    }
    const personal = (await this.personal(own.uid, uid)) ?? (await this.legacyOwnerRecord(own));
    if (!own.training && personal) {
      // Fez a formação antes de cadastrar o ponto: o selo passa para o ponto agora.
      const training: PointTraining = { ...personal, dueAt: null };
      await this.db.doc(`points/${uid}`).update({ training: pointTrainingDoc(training) });
      return { personUid: uid, role: "owner", point: { ...own, training }, personal };
    }
    return { personUid: uid, role: "owner", point: own, personal };
  }

  async find(pointUid: string): Promise<PartnerPoint | null> {
    const doc = await this.db.doc(`points/${pointUid}`).get();
    return doc.exists ? { uid: pointUid, training: parsePointTraining(doc.get("training")) } : null;
  }

  async saveCompletion(pointUid: string, personUid: string, training: PointTraining): Promise<void> {
    const point = this.db.doc(`points/${pointUid}`);
    const batch = this.db.batch();
    batch.set(this.db.doc(`points/${pointUid}/trainees/${personUid}`), personDoc(training));
    // Sem ponto ainda: só a conclusão da pessoa; o selo vem quando o ponto for cadastrado.
    if ((await point.get()).exists) batch.update(point, { training: pointTrainingDoc(training) });
    await batch.commit();
  }

  async listCompletedBefore(version: number): Promise<PartnerPoint[]> {
    const snap = await this.db.collection("points").where("training.version", "<", version).get();
    return snap.docs.map((d) => ({ uid: d.id, training: parsePointTraining(d.get("training")) }));
  }

  async setDueAt(uid: string, dueAt: number): Promise<void> {
    await this.db.doc(`points/${uid}`).update({ "training.dueAt": Timestamp.fromMillis(dueAt) });
  }

  private async isCompany(uid: string): Promise<boolean> {
    return (await this.db.doc(`users/${uid}`).get()).get("role") === "company";
  }

  private async personal(pointUid: string, personUid: string): Promise<PersonTraining | null> {
    return parsePersonTraining((await this.db.doc(`points/${pointUid}/trainees/${personUid}`).get()).data());
  }

  /** Selo antigo (sem nenhum registro em trainees): é da dona. */
  private async legacyOwnerRecord(point: PartnerPoint): Promise<PersonTraining | null> {
    if (!point.training) return null;
    const any = await this.db.collection(`points/${point.uid}/trainees`).limit(1).get();
    return any.docs.length === 0 ? parsePersonTraining(point.training) : null;
  }
}
