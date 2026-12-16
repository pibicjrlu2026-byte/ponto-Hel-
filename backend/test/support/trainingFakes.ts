import type { AdminDirectory } from "../../src/modules/account/ports.js";
import type { DeliverySummary, UserNotifier } from "../../src/modules/devices/notifyUser.js";
import type { PushMessage } from "../../src/modules/devices/ports.js";
import type { TrainingEvent, TrainingEventType } from "../../src/modules/training/events.js";
import type { PartnerPoint, PartnerTrainingRepository, ProtocolRepository, Trainee, TrainingEventLog } from "../../src/modules/training/ports.js";
import { publish, withoutAnswers, type Protocol, type ProtocolDraft, type ProtocolStamp } from "../../src/modules/training/protocol.js";
import { MAIN_PROTOCOL_ID, type Completion } from "../../src/modules/training/completions.js";
import type { PointTraining } from "../../src/modules/training/status.js";
import { NOW } from "./fakes.js";

/** Protocolo pequeno: 2 módulos, 5 perguntas no total. */
export const DRAFT: ProtocolDraft = {
  graceDays: 2,
  reviewNote: null,
  modules: [
    { id: "acolher", title: "Acolher", summary: "s", content: ["c"], questions: [
      { id: "q1", prompt: "p", options: ["a", "b"], answer: 1 },
      { id: "q2", prompt: "p", options: ["a", "b"], answer: 0 },
    ] },
    { id: "rede", title: "Rede", summary: "s", content: ["c"], questions: [
      { id: "q1", prompt: "p", options: ["a", "b", "c"], answer: 2 },
      { id: "q2", prompt: "p", options: ["a", "b"], answer: 1 },
      { id: "q3", prompt: "p", options: ["a", "b"], answer: 0 },
    ] },
  ],
};

export const ALL_RIGHT = { acolher: { q1: 1, q2: 0 }, rede: { q1: 2, q2: 1, q3: 0 } };

export const stamp = (version: number, over: Partial<ProtocolStamp> = {}): ProtocolStamp => ({ id: MAIN_PROTOCOL_ID, name: "Formação básica", version, publishedAt: NOW, ...over });
/** Conclusão da versão `version` do protocolo principal, há 50 dias. */
export const completed = (version: number, over: Partial<Completion> = {}): Completion => ({ protocolId: MAIN_PROTOCOL_ID, name: "Formação básica", version, completedAt: NOW - 50 * 24 * 60 * 60_000, score: 90, ...over });

/** Repositórios da formação em memória. */
export class MemoryTraining implements ProtocolRepository, PartnerTrainingRepository, TrainingEventLog, AdminDirectory, UserNotifier {
  /** O protocolo principal; os adicionais ficam em `extra`. */
  protocol: Protocol | null = publish(DRAFT, stamp(1, { publishedAt: NOW - 100 * 24 * 60 * 60_000 }));
  extra = new Map<string, Protocol>();
  archive: Protocol[] = [];
  partners = new Map<string, PointTraining | null>();
  completions = new Map<string, Completion[]>();
  events: (TrainingEvent & { uid: string })[] = [];
  admins = new Set<string>(["equipe"]);
  pushes: { uid: string; message: PushMessage }[] = [];
  devicesByUid = new Map<string, number>();

  async current(id = MAIN_PROTOCOL_ID) { return (id === MAIN_PROTOCOL_ID ? this.protocol : this.extra.get(id)) ?? null; }
  async published() { return [...(this.protocol ? [this.protocol] : []), ...this.extra.values()].map(withoutAnswers); }
  async lastVersion(id: string) { return Math.max(0, ...this.archive.filter((p) => p.id === id).map((p) => p.version)); }
  async publish(p: Protocol) {
    // Sem await entre conferir e gravar: faz o papel da transação.
    const on = p.id === MAIN_PROTOCOL_ID ? this.protocol : this.extra.get(p.id);
    if ((on?.version ?? Math.max(0, ...this.archive.filter((a) => a.id === p.id).map((a) => a.version))) !== p.version - 1) return false;
    if (p.id === MAIN_PROTOCOL_ID) this.protocol = p;
    else this.extra.set(p.id, p);
    this.archive.push(p);
    return true;
  }
  async retire(id: string) { this.extra.delete(id); }
  async findTrainee(uid: string): Promise<Trainee | null> {
    if (!this.partners.has(uid)) return null;
    return { personUid: uid, role: "owner", point: { uid, exists: true, training: this.partners.get(uid) ?? null }, completions: [...(this.completions.get(uid) ?? [])] };
  }
  async saveCompletion(uid: string, c: Completion, seal: PointTraining | null) {
    const done = this.completions.get(uid) ?? [];
    if (done.some((d) => d.protocolId === c.protocolId && d.version === c.version)) return false;
    this.completions.set(uid, [...done, c]);
    if (seal) this.partners.set(uid, seal);
    return true;
  }
  async listSealed(): Promise<PartnerPoint[]> {
    return [...this.partners].filter(([, t]) => t).map(([uid, training]) => ({ uid, exists: true, training }));
  }
  async saveSeal(uid: string, seal: PointTraining) { this.partners.set(uid, seal); }
  async startGrace(uids: readonly string[], dueAt: number) { for (const uid of uids) this.partners.set(uid, { ...this.partners.get(uid)!, dueAt }); }
  async append(uid: string, event: TrainingEvent) { this.events.push({ ...event, uid }); }
  async has(uid: string, type: TrainingEventType, version: number) {
    return this.events.some((e) => e.uid === uid && e.type === type && e.version === version);
  }
  async isAdmin(uid: string) { return this.admins.has(uid); }
  async execute(uid: string, message: PushMessage): Promise<DeliverySummary> {
    this.pushes.push({ uid, message });
    const sent = this.devicesByUid.get(uid) ?? 0;
    return { sent, failed: 0, invalidated: 0 };
  }
  typesOf(uid: string) { return this.events.filter((e) => e.uid === uid).map((e) => e.type); }
}
