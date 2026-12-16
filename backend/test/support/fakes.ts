import type { Profile, ProfileRepository } from "../../src/modules/account/ports.js";
import type { NewAlert } from "../../src/modules/alerts/alert.js";
import type { SentAlertRecord, ServiceRating } from "../../src/modules/alerts/history.js";
import type { AlertRepository, AlertTrail, DeliveryRecord, NotificationLog, SenderAlerts, SentAlertHistory } from "../../src/modules/alerts/ports.js";
import type { Device } from "../../src/modules/devices/device.js";
import type { DeviceRepository, PushResult, PushSender } from "../../src/modules/devices/ports.js";
import type { Fix } from "../../src/modules/locations/fix.js";
import type { LastLocationRepository } from "../../src/modules/locations/ports.js";
import type { ApprovedPoint } from "../../src/modules/points/point.js";
import type { PointsReader } from "../../src/modules/points/ports.js";

/** Banco em memória que implementa as mesmas portas dos repositórios do Firestore. */
export class MemoryDb implements PointsReader, ProfileRepository, AlertRepository, AlertTrail, SenderAlerts, SentAlertHistory, LastLocationRepository, DeviceRepository, NotificationLog {
  points: ApprovedPoint[] = [];
  profiles = new Map<string, Profile>();
  contacts = new Map<string, string[]>();
  alerts = new Map<string, NewAlert & { status: string; createdAt: number }>();
  tracks = new Map<string, Fix[]>();
  lastFix = new Map<string, Fix>();
  devices = new Map<string, Device[]>();
  logs: DeliveryRecord[] = [];
  constructor(private readonly nowMs: () => number) {}

  async listApproved() { return this.points; }
  async get(uid: string) { return this.profiles.get(uid) ?? null; }
  async contactsOf(uid: string) { return this.contacts.get(uid) ?? []; }
  async createIfAbsent(a: NewAlert) {
    if (this.alerts.has(a.id)) return false;
    this.alerts.set(a.id, { ...a, status: "open", createdAt: this.nowMs() });
    return true;
  }
  async openAlertIdsFrom(uid: string, since: number) {
    return [...this.alerts.values()].filter((a) => a.fromUid === uid && a.status !== "closed" && a.createdAt >= since).map((a) => a.id);
  }
  async closeBySender(id: string, _cancelled = false) {
    const a = this.alerts.get(id);
    if (a) this.alerts.set(id, { ...a, status: "closed" });
    this.tracks.delete(id);
  }
  ratings = new Map<string, ServiceRating>();
  async sentAlerts(uid: string): Promise<SentAlertRecord[]> {
    return [...this.alerts.values()]
      .filter((a) => a.fromUid === uid)
      .map((a) => ({ id: a.id, toType: a.toType, toUid: a.toUid, status: a.status, createdAtMs: a.createdAt, closedBySender: false, outcomeType: null, rating: this.ratings.get(a.id) ?? null }));
  }
  async appendLocations(id: string, fixes: Fix[]) { this.tracks.set(id, [...(this.tracks.get(id) ?? []), ...fixes]); }
  async last(uid: string) { return this.lastFix.get(uid) ?? null; }
  async save(uid: string, fix: Fix) { this.lastFix.set(uid, fix); }
  async upsert(uid: string, d: Device) { this.devices.set(uid, [...this.devicesOf(uid).filter((x) => x.deviceId !== d.deviceId), d]); }
  async remove(uid: string, id: string) { this.devices.set(uid, this.devicesOf(uid).filter((x) => x.deviceId !== id)); }
  async list(uid: string) { return this.devicesOf(uid); }
  async removeToken(uid: string, token: string) { this.devices.set(uid, this.devicesOf(uid).filter((x) => x.token !== token)); }
  async record(e: DeliveryRecord) { this.logs.push(e); }
  private devicesOf(uid: string) { return this.devices.get(uid) ?? []; }
}

export class FakePush implements PushSender {
  sent: { tokens: string[]; title: string; body: string }[] = [];
  constructor(private readonly invalid: Set<string> = new Set()) {}
  async send(tokens: string[], m: { title: string; body: string }): Promise<PushResult[]> {
    this.sent.push({ tokens, title: m.title, body: m.body });
    return tokens.map((t) => ({ token: t, ok: !this.invalid.has(t), invalidToken: this.invalid.has(t) }));
  }
}

export const NOW = Date.UTC(2026, 11, 8, 12);
export const fixedClock = { now: () => NOW };

export const DAY = 24 * 60 * 60_000;

/** Ponto liberado com a formação v1 em dia, salvo indicação em contrário. */
export const point = (id: string, lat: number, lng: number, over: Partial<ApprovedPoint> = {}): ApprovedPoint => ({
  id, name: id, activity: null, address: null, hours: null, schedule: null, phone: null, lat, lng,
  training: { version: 1, completedAt: NOW - DAY, score: 90, dueAt: null },
  ...over,
});

/** Ana tem uma padaria aprovada perto, um ponto longe e a contato Bia. */
export function seededDb(): MemoryDb {
  const db = new MemoryDb(fixedClock.now);
  db.profiles.set("ana", { uid: "ana", name: "Ana Souza", role: "user" });
  db.points = [{ ...point("loja", -9.556, -35.776), name: "Padaria" }, { ...point("longe", -9.9, -35.9), name: "Longe" }];
  db.contacts.set("ana", ["bia"]);
  return db;
}

/** Leitura de GPS perto da padaria, 1 s antes de NOW. */
export const fixNearShop = (over: Partial<Fix> = {}): Fix => ({ lat: -9.5618, lng: -35.7822, accuracy: 15, recordedAt: NOW - 1000, ...over });
