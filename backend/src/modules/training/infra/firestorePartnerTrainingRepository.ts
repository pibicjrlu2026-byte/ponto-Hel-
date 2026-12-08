import { FieldValue, Timestamp, type Firestore } from "firebase-admin/firestore";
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

/** Teto de pessoas lidas por ponto. */
const MAX_PEOPLE = 50;

/**
 * points/{uid}.training: selo do ponto. points/{uid}/trainees/{pessoa}: conclusão
 * de cada pessoa. staff/{uid}.pointUid: ponto de quem é da equipe.
 *
 * Legado: antes da equipe só a dona fazia a formação e nada ia para trainees.
 * Ponto com selo e sem nenhum registro em trainees conta como formação da dona.
 */
export class FirestorePartnerTrainingRepository implements PartnerTrainingRepository {
  constructor(private readonly db: Firestore) {}

  async findTrainee(uid: string): Promise<Trainee | null> {
    const own = await this.find(uid);
    if (own) return { personUid: uid, role: "owner", point: own, personal: (await this.personal(own.uid, uid)) ?? (await this.legacyOwnerRecord(own)) };
    const pointUid = (await this.db.doc(`staff/${uid}`).get()).get("pointUid");
    const point = typeof pointUid === "string" && pointUid !== uid ? await this.find(pointUid) : null;
    return point ? { personUid: uid, role: "staff", point, personal: await this.personal(point.uid, uid) } : null;
  }

  async find(pointUid: string): Promise<PartnerPoint | null> {
    const doc = await this.db.doc(`points/${pointUid}`).get();
    return doc.exists ? { uid: pointUid, training: parsePointTraining(doc.get("training")) } : null;
  }

  async saveCompletion(pointUid: string, personUid: string, training: PointTraining): Promise<void> {
    const point = await this.find(pointUid);
    const legacy = point && personUid !== pointUid ? await this.legacyOwnerRecord(point) : null;
    const batch = this.db.batch();
    // Guarda a formação antiga da dona antes de o selo passar a ser de outra pessoa.
    if (legacy) batch.set(this.db.doc(`points/${pointUid}/trainees/${pointUid}`), personDoc(legacy));
    batch.set(this.db.doc(`points/${pointUid}/trainees/${personUid}`), personDoc(training));
    batch.update(this.db.doc(`points/${pointUid}`), { training: pointTrainingDoc(training) });
    await batch.commit();
  }

  async listPeople(pointUid: string): Promise<PersonTraining[]> {
    const [point, trainees, staff] = await Promise.all([
      this.find(pointUid),
      this.db.collection(`points/${pointUid}/trainees`).limit(MAX_PEOPLE).get(),
      this.db.collection("staff").where("pointUid", "==", pointUid).limit(MAX_PEOPLE).get(),
    ]);
    if (!point) return [];
    if (trainees.docs.length === 0) {
      const legacy = await this.legacyOwnerRecord(point);
      return legacy ? [legacy] : [];
    }
    const members = new Set([pointUid, ...staff.docs.map((d) => d.id)]);
    return trainees.docs.filter((d) => members.has(d.id)).flatMap((d) => parsePersonTraining(d.data()) ?? []);
  }

  async replaceTraining(pointUid: string, training: PointTraining | null): Promise<void> {
    await this.db.doc(`points/${pointUid}`).update({ training: training ? pointTrainingDoc(training) : FieldValue.delete() });
  }

  async listCompletedBefore(version: number): Promise<PartnerPoint[]> {
    const snap = await this.db.collection("points").where("training.version", "<", version).get();
    return snap.docs.map((d) => ({ uid: d.id, training: parsePointTraining(d.get("training")) }));
  }

  async setDueAt(uid: string, dueAt: number): Promise<void> {
    await this.db.doc(`points/${uid}`).update({ "training.dueAt": Timestamp.fromMillis(dueAt) });
  }

  private async personal(pointUid: string, personUid: string): Promise<PersonTraining | null> {
    return parsePersonTraining((await this.db.doc(`points/${pointUid}/trainees/${personUid}`).get()).data());
  }

  /** Selo de antes da equipe (sem nenhum registro em trainees): é da dona. */
  private async legacyOwnerRecord(point: PartnerPoint): Promise<PersonTraining | null> {
    if (!point.training) return null;
    const any = await this.db.collection(`points/${point.uid}/trainees`).limit(1).get();
    return any.docs.length === 0 ? parsePersonTraining(point.training) : null;
  }
}
