import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

/** Encrypts bearer codes at rest so only an authenticated admin can copy unused codes. */
export class AccessCodeCipher {
  private readonly key: Buffer;
  constructor(keyMaterial = process.env.FIREBASE_SERVICE_ACCOUNT ?? "local-development-only") {
    this.key = createHash("sha256").update(keyMaterial).digest();
  }
  encrypt(value: string): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", this.key, iv);
    const ciphertext = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
    return [iv, cipher.getAuthTag(), ciphertext].map((part) => part.toString("base64url")).join(".");
  }
  decrypt(value: unknown): string | null {
    if (typeof value !== "string") return null;
    try {
      const parts = value.split(".");
      if (parts.length !== 3) return null;
      const [ivText, tagText, bodyText] = parts;
      if (!ivText || !tagText || !bodyText) return null;
      const decipher = createDecipheriv("aes-256-gcm", this.key, Buffer.from(ivText, "base64url"));
      decipher.setAuthTag(Buffer.from(tagText, "base64url"));
      return Buffer.concat([decipher.update(Buffer.from(bodyText, "base64url")), decipher.final()]).toString("utf8");
    } catch { return null; }
  }
}
