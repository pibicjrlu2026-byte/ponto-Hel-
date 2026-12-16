import { Timestamp, type DocumentData, type Firestore } from "firebase-admin/firestore";
import { MAIN_PROTOCOL_ID, MAIN_PROTOCOL_NAME } from "../completions.js";
import type { ProtocolRepository } from "../ports.js";
import { withoutAnswers, type Protocol, type PublicProtocol } from "../protocol.js";

/** Gabarito por módulo e pergunta, guardado fora do documento público. */
type AnswerKey = Record<string, Record<string, number>>;

const answerKeyOf = (protocol: Protocol): AnswerKey =>
  Object.fromEntries(protocol.modules.map((m) => [m.id, Object.fromEntries(m.questions.map((q) => [q.id, q.answer]))]));

const toDocument = (protocol: PublicProtocol | Protocol) => ({ ...protocol, publishedAt: Timestamp.fromMillis(protocol.publishedAt) });

/** O principal segue em training/current e com a versão como id: é o que já está gravado e o que os apps antigos leem. */
const docId = (id: string) => (id === MAIN_PROTOCOL_ID ? "current" : id);
const versionId = (id: string, version: number) => (id === MAIN_PROTOCOL_ID ? String(version) : `${id}-v${version}`);

function fromDocument(id: string, data: DocumentData): PublicProtocol | null {
  if (data.retiredAt) return null;
  const main = id === "current";
  return { ...(data as PublicProtocol), id: main ? MAIN_PROTOCOL_ID : id, name: data.name ?? (main ? MAIN_PROTOCOL_NAME : id), publishedAt: (data.publishedAt as Timestamp).toMillis() };
}

/**
 * training/{current | id}: protocolo no ar, sem gabarito (retiredAt: saiu do ar).
 * trainingAnswers/{versão}: gabarito. trainingVersions/{versão}: arquivo completo, nunca sobrescrito.
 */
export class FirestoreProtocolRepository implements ProtocolRepository {
  constructor(private readonly db: Firestore) {}

  async current(id = MAIN_PROTOCOL_ID): Promise<Protocol | null> {
    const doc = await this.db.doc(`training/${docId(id)}`).get();
    const protocol = doc.exists ? fromDocument(doc.id, doc.data()!) : null;
    if (!protocol) return null;
    const key = ((await this.db.doc(`trainingAnswers/${versionId(id, protocol.version)}`).get()).data()?.answers ?? {}) as AnswerKey;
    return { ...protocol, modules: protocol.modules.map((m) => ({ ...m, questions: m.questions.map((q) => ({ ...q, answer: key[m.id]?.[q.id] ?? -1 })) })) };
  }

  async published(): Promise<PublicProtocol[]> {
    const snap = await this.db.collection("training").get();
    return snap.docs
      .flatMap((d) => fromDocument(d.id, d.data()) ?? [])
      .sort((a, b) => Number(b.id === MAIN_PROTOCOL_ID) - Number(a.id === MAIN_PROTOCOL_ID) || a.publishedAt - b.publishedAt);
  }

  async lastVersion(id: string): Promise<number> {
    return Number((await this.db.doc(`training/${docId(id)}`).get()).get("version") ?? 0);
  }

  async publish(protocol: Protocol): Promise<boolean> {
    const ref = this.db.doc(`training/${docId(protocol.id)}`);
    const version = versionId(protocol.id, protocol.version);
    return this.db.runTransaction(async (tx) => {
      const last = Number((await tx.get(ref)).get("version") ?? 0);
      if (last !== protocol.version - 1) return false;
      tx.set(this.db.doc(`trainingVersions/${version}`), toDocument(protocol));
      tx.set(this.db.doc(`trainingAnswers/${version}`), { version: protocol.version, answers: answerKeyOf(protocol) });
      tx.set(ref, toDocument(withoutAnswers(protocol)));
      return true;
    });
  }

  async retire(id: string): Promise<void> {
    const ref = this.db.doc(`training/${docId(id)}`);
    if ((await ref.get()).exists) await ref.update({ retiredAt: Timestamp.now() });
  }
}
