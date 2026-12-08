import { FieldValue, type Firestore } from "firebase-admin/firestore";
import { newSecret } from "../code.js";
import type { PointSecrets } from "../ports.js";

const GRPC_ALREADY_EXISTS = 6;

/** pointSecrets/{pointId}: negado a todos nas regras; o código em si nunca é gravado. */
export class FirestorePointSecrets implements PointSecrets {
  constructor(private readonly db: Firestore) {}

  async secretFor(pointId: string): Promise<Uint8Array> {
    const ref = this.db.doc(`pointSecrets/${pointId}`);
    const saved = await ref.get();
    if (saved.exists) return Buffer.from(saved.get("secret") as string, "base64");
    const secret = newSecret();
    try {
      await ref.create({ secret: secret.toString("base64"), createdAt: FieldValue.serverTimestamp() });
      return secret;
    } catch (e) {
      // Duas consultas ao mesmo tempo: vale o segredo de quem gravou primeiro.
      if ((e as { code?: number }).code !== GRPC_ALREADY_EXISTS) throw e;
      return Buffer.from((await ref.get()).get("secret") as string, "base64");
    }
  }
}
