import { Timestamp, type DocumentData, type Firestore } from "firebase-admin/firestore";
import type { ProtocolRepository } from "../ports.js";
import { withoutAnswers, type Protocol, type PublicProtocol } from "../protocol.js";

/** Gabarito por módulo e pergunta, guardado fora do documento público. */
type AnswerKey = Record<string, Record<string, number>>;

const answerKeyOf = (protocol: Protocol): AnswerKey =>
  Object.fromEntries(protocol.modules.map((m) => [m.id, Object.fromEntries(m.questions.map((q) => [q.id, q.answer]))]));

const toDocument = (protocol: PublicProtocol | Protocol) => ({ ...protocol, publishedAt: Timestamp.fromMillis(protocol.publishedAt) });

function fromDocuments(current: DocumentData, key: AnswerKey): Protocol {
  const publicProtocol = current as PublicProtocol & { publishedAt: Timestamp };
  return {
    ...publicProtocol,
    publishedAt: publicProtocol.publishedAt.toMillis(),
    modules: publicProtocol.modules.map((m) => ({ ...m, questions: m.questions.map((q) => ({ ...q, answer: key[m.id]?.[q.id] ?? -1 })) })),
  };
}

/**
 * training/current: protocolo atual sem gabarito (leitura para quem está logado).
 * trainingAnswers/{versão}: gabarito. trainingVersions/{versão}: arquivo completo.
 */
export class FirestoreProtocolRepository implements ProtocolRepository {
  constructor(private readonly db: Firestore) {}

  async current(): Promise<Protocol | null> {
    const current = await this.db.doc("training/current").get();
    if (!current.exists) return null;
    const data = current.data()!;
    const key = await this.db.doc(`trainingAnswers/${data.version}`).get();
    return fromDocuments(data, (key.data()?.answers ?? {}) as AnswerKey);
  }

  async publish(protocol: Protocol): Promise<void> {
    const batch = this.db.batch();
    batch.set(this.db.doc(`trainingVersions/${protocol.version}`), toDocument(protocol));
    batch.set(this.db.doc(`trainingAnswers/${protocol.version}`), { version: protocol.version, answers: answerKeyOf(protocol) });
    batch.set(this.db.doc("training/current"), toDocument(withoutAnswers(protocol)));
    await batch.commit();
  }
}
