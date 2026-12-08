import { FieldValue, type Firestore } from "firebase-admin/firestore";
import type { Device } from "../device.js";
import type { DeviceRepository } from "../ports.js";

export class FirestoreDeviceRepository implements DeviceRepository {
  constructor(private readonly db: Firestore) {}

  async upsert(uid: string, device: Device): Promise<void> {
    await this.devices(uid).doc(device.deviceId).set({ platform: device.platform, token: device.token, updatedAt: FieldValue.serverTimestamp() });
  }

  async remove(uid: string, deviceId: string): Promise<void> {
    await this.devices(uid).doc(deviceId).delete();
  }

  async list(uid: string): Promise<Device[]> {
    const snap = await this.devices(uid).get();
    return snap.docs.map((d) => ({ deviceId: d.id, platform: d.get("platform"), token: d.get("token") }));
  }

  async removeToken(uid: string, token: string): Promise<void> {
    const snap = await this.devices(uid).where("token", "==", token).get();
    await Promise.all(snap.docs.map((d) => d.ref.delete()));
  }

  private devices(uid: string) {
    return this.db.collection(`users/${uid}/devices`);
  }
}
