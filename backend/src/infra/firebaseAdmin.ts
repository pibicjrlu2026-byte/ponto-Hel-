/**
 * Implementações das portas com o Firebase Admin SDK (conta de serviço).
 * Coleções só do servidor: users/{uid}/devices, users/{uid}/private/location,
 * alerts/{id}/locations e notifications (as regras negam acesso direto do app).
 */
import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { FieldValue, getFirestore, Timestamp, type Firestore } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";
import type { Fix } from "../domain/location.js";
import type { AlertsStore, Device, DevicesStore, LocationStore, NewAlert, NotificationLog, PointsReader, Profile, ProfilesReader, PushResult, PushSender } from "../domain/ports.js";
import { toPublicPoint, type PublicPoint } from "../domain/points.js";
import { serviceAccount } from "./config.js";

let app: App | null = null;

export function adminApp(): App | null {
  if (app) return app;
  const sa = serviceAccount();
  if (!sa) return null;
  app = getApps()[0] ?? initializeApp({ credential: cert({ projectId: sa.project_id, clientEmail: sa.client_email, privateKey: sa.private_key }) });
  return app;
}

const fixDoc = (f: Fix) => ({ lat: f.lat, lng: f.lng, accuracy: f.accuracy, recordedAt: Timestamp.fromMillis(f.recordedAt) });
const toFix = (d: FirebaseFirestore.DocumentData): Fix => ({ lat: d.lat, lng: d.lng, accuracy: d.accuracy, recordedAt: (d.recordedAt as Timestamp).toMillis() });

export class AdminRepos implements PointsReader, ProfilesReader, AlertsStore, LocationStore, DevicesStore, NotificationLog {
  private readonly db: Firestore;
  constructor(app: App) {
    this.db = getFirestore(app);
  }

  async listApproved(): Promise<PublicPoint[]> {
    const snap = await this.db.collection("points").where("status", "==", "liberado").limit(500).get();
    return snap.docs.flatMap((d) => {
      const p = toPublicPoint(d.id, d.data());
      return p ? [p] : [];
    });
  }

  async get(uid: string): Promise<Profile | null> {
    const d = await this.db.doc(`users/${uid}`).get();
    if (!d.exists) return null;
    const data = d.data()!;
    return { uid, name: String(data.name), role: data.role };
  }

  async contactsOf(uid: string): Promise<string[]> {
    return (await this.db.collection(`users/${uid}/contacts`).get()).docs.map((d) => d.id);
  }

  async createIfAbsent(a: NewAlert): Promise<boolean> {
    try {
      await this.db.doc(`alerts/${a.id}`).create({
        fromUid: a.fromUid,
        fromName: a.fromName,
        toType: a.toType,
        toUid: a.toUid,
        lat: a.lat,
        lng: a.lng,
        status: "open",
        source: "api",
        createdAt: FieldValue.serverTimestamp(),
      });
      return true;
    } catch (e) {
      if ((e as { code?: number }).code === 6) return false; // ALREADY_EXISTS
      throw e;
    }
  }

  async openAlertIdsFrom(uid: string, sinceMs: number): Promise<string[]> {
    // Só igualdade na consulta (dispensa índice composto); a janela de tempo é filtrada aqui.
    const snap = await this.db.collection("alerts").where("fromUid", "==", uid).limit(200).get();
    return snap.docs
      .filter((d) => d.get("status") !== "closed" && ((d.get("createdAt") as Timestamp | undefined)?.toMillis() ?? 0) >= sinceMs)
      .map((d) => d.id);
  }

  async appendLocations(alertId: string, fixes: Fix[]): Promise<void> {
    const batch = this.db.batch();
    for (const f of fixes) batch.create(this.db.collection(`alerts/${alertId}/locations`).doc(), { ...fixDoc(f), receivedAt: FieldValue.serverTimestamp() });
    const last = fixes[fixes.length - 1];
    if (last) batch.update(this.db.doc(`alerts/${alertId}`), { lat: last.lat, lng: last.lng, locationAt: Timestamp.fromMillis(last.recordedAt) });
    await batch.commit();
  }

  async last(uid: string): Promise<Fix | null> {
    const d = await this.db.doc(`users/${uid}/private/location`).get();
    return d.exists ? toFix(d.data()!) : null;
  }

  async save(uid: string, fix: Fix): Promise<void> {
    await this.db.doc(`users/${uid}/private/location`).set({ ...fixDoc(fix), updatedAt: FieldValue.serverTimestamp() });
  }

  async upsert(uid: string, device: Device): Promise<void> {
    await this.db.doc(`users/${uid}/devices/${device.deviceId}`).set({ platform: device.platform, token: device.token, updatedAt: FieldValue.serverTimestamp() });
  }

  async remove(uid: string, deviceId: string): Promise<void> {
    await this.db.doc(`users/${uid}/devices/${deviceId}`).delete();
  }

  async list(uid: string): Promise<Device[]> {
    return (await this.db.collection(`users/${uid}/devices`).get()).docs.map((d) => ({ deviceId: d.id, platform: d.get("platform"), token: d.get("token") }));
  }

  async removeToken(uid: string, token: string): Promise<void> {
    const snap = await this.db.collection(`users/${uid}/devices`).where("token", "==", token).get();
    await Promise.all(snap.docs.map((d) => d.ref.delete()));
  }

  async record(entry: { alertId: string; toUid: string; sent: number; failed: number; invalidated: number }): Promise<void> {
    await this.db.collection("notifications").add({ ...entry, createdAt: FieldValue.serverTimestamp() });
  }
}

/** Erros do FCM que significam "este token não existe mais" (equivalente ao DeviceNotRegistered). */
const INVALID_TOKEN_CODES = new Set(["messaging/registration-token-not-registered", "messaging/invalid-registration-token"]);

export class FcmPushSender implements PushSender {
  constructor(private readonly app: App) {}

  async send(tokens: string[], message: { title: string; body: string; data: Record<string, string> }): Promise<PushResult[]> {
    if (tokens.length === 0) return [];
    const res = await getMessaging(this.app).sendEachForMulticast({
      tokens,
      notification: { title: message.title, body: message.body },
      data: message.data,
      android: { priority: "high", notification: { channelId: "alertas", sound: "default" } },
      apns: { payload: { aps: { sound: "default" } } },
    });
    return res.responses.map((r, i) => ({
      token: tokens[i]!,
      ok: r.success,
      invalidToken: !r.success && INVALID_TOKEN_CODES.has(r.error?.code ?? ""),
    }));
  }
}

export const systemClock = { now: () => Date.now() };
