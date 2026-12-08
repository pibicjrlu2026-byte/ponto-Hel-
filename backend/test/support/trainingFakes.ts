import type { AdminDirectory } from "../../src/modules/account/ports.js";
import type { DeliverySummary, UserNotifier } from "../../src/modules/devices/notifyUser.js";
import type { PushMessage } from "../../src/modules/devices/ports.js";
import type { TrainingEvent, TrainingEventType } from "../../src/modules/training/events.js";
import type { StaffDirectory } from "../../src/modules/team/ports.js";
import type { PartnerPoint, PartnerTrainingRepository, ProtocolRepository, Trainee, TrainingEventLog } from "../../src/modules/training/ports.js";
import { publish, type Protocol, type ProtocolDraft } from "../../src/modules/training/protocol.js";
import type { PersonTraining, PointTraining } from "../../src/modules/training/status.js";
import { NOW } from "./fakes.js";

/** Protocolo pequeno: 2 módulos, 5 perguntas no total. */
export const DRAFT: ProtocolDraft = {
  graceDays: 30,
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

/** Repositórios da formação em memória. */
export class MemoryTraining implements ProtocolRepository, PartnerTrainingRepository, TrainingEventLog, AdminDirectory, UserNotifier, StaffDirectory {
  protocol: Protocol | null = publish(DRAFT, 1, NOW - 100 * 24 * 60 * 60_000);
  archive: Protocol[] = [];
  partners = new Map<string, PointTraining | null>();
  /** Conclusões por ponto e por pessoa. */
  people = new Map<string, Map<string, PersonTraining>>();
  /** uid da equipe → ponto. */
  staff = new Map<string, string>();
  events: (TrainingEvent & { uid: string })[] = [];
  admins = new Set<string>(["equipe"]);
  pushes: { uid: string; message: PushMessage }[] = [];
  devicesByUid = new Map<string, number>();

  async current() { return this.protocol; }
  async publish(p: Protocol) { this.protocol = p; this.archive.push(p); }
  async find(uid: string): Promise<PartnerPoint | null> {
    return this.partners.has(uid) ? { uid, training: this.partners.get(uid) ?? null } : null;
  }
  async findTrainee(uid: string): Promise<Trainee | null> {
    const pointUid = this.partners.has(uid) ? uid : this.staff.get(uid);
    const point = pointUid ? await this.find(pointUid) : null;
    if (!point) return null;
    return { personUid: uid, role: point.uid === uid ? "owner" : "staff", point, personal: this.people.get(point.uid)?.get(uid) ?? null };
  }
  async saveCompletion(pointUid: string, personUid: string, training: PointTraining) {
    const { dueAt: _, ...person } = training;
    this.people.set(pointUid, new Map(this.people.get(pointUid)).set(personUid, person));
    this.partners.set(pointUid, training);
  }
  async listPeople(pointUid: string) {
    const members = new Set([pointUid, ...(await this.staffOf(pointUid))]);
    return [...(this.people.get(pointUid) ?? [])].filter(([uid]) => members.has(uid)).map(([, t]) => t);
  }
  async replaceTraining(pointUid: string, training: PointTraining | null) { this.partners.set(pointUid, training); }
  async staffOf(pointUid: string) { return [...this.staff].filter(([, p]) => p === pointUid).map(([uid]) => uid); }
  async listCompletedBefore(version: number) {
    return [...this.partners].filter(([, t]) => t && t.version < version).map(([uid, training]) => ({ uid, training }));
  }
  async setDueAt(uid: string, dueAt: number) { this.partners.set(uid, { ...this.partners.get(uid)!, dueAt }); }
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
