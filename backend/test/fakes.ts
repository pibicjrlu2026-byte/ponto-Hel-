import type { Fix } from "../src/domain/location.js";
import type { AlertsStore, Device, DevicesStore, LocationStore, NewAlert, NotificationLog, PointsReader, Profile, ProfilesReader, PushResult, PushSender } from "../src/domain/ports.js";
import type { PublicPoint } from "../src/domain/points.js";

/** Banco em memória que implementa as mesmas portas do Firebase. */
export class MemoryDb implements PointsReader, ProfilesReader, AlertsStore, LocationStore, DevicesStore, NotificationLog {
  points: PublicPoint[] = [];
  profiles = new Map<string, Profile>();
  contacts = new Map<string, string[]>();
  alerts = new Map<string, NewAlert & { status: string; createdAt: number }>();
  tracks = new Map<string, Fix[]>();
  lastFix = new Map<string, Fix>();
  devices = new Map<string, Device[]>();
  logs: { alertId: string; sent: number; failed: number; invalidated: number }[] = [];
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
  async appendLocations(id: string, fixes: Fix[]) { this.tracks.set(id, [...(this.tracks.get(id) ?? []), ...fixes]); }
  async last(uid: string) { return this.lastFix.get(uid) ?? null; }
  async save(uid: string, fix: Fix) { this.lastFix.set(uid, fix); }
  async upsert(uid: string, d: Device) { this.devices.set(uid, [...(this.devices.get(uid) ?? []).filter((x) => x.deviceId !== d.deviceId), d]); }
  async remove(uid: string, id: string) { this.devices.set(uid, (this.devices.get(uid) ?? []).filter((x) => x.deviceId !== id)); }
  async list(uid: string) { return this.devices.get(uid) ?? []; }
  async removeToken(uid: string, token: string) { this.devices.set(uid, (this.devices.get(uid) ?? []).filter((x) => x.token !== token)); }
  async record(e: { alertId: string; sent: number; failed: number; invalidated: number }) { this.logs.push(e); }
}

export class FakePush implements PushSender {
  sent: { tokens: string[]; title: string; body: string }[] = [];
  constructor(private readonly invalid: Set<string> = new Set()) {}
  async send(tokens: string[], m: { title: string; body: string }): Promise<PushResult[]> {
    this.sent.push({ tokens, title: m.title, body: m.body });
    return tokens.map((t) => ({ token: t, ok: !this.invalid.has(t), invalidToken: this.invalid.has(t) }));
  }
}
