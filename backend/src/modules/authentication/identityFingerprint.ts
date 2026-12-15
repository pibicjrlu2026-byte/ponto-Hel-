import { createHmac } from "node:crypto";

export interface IdentityFingerprint {
  forDocument(document: string): string;
}

/** Stable server-only pseudonym used to bind a redeemed invitation to the account's document. */
export class HmacIdentityFingerprint implements IdentityFingerprint {
  constructor(private readonly keyMaterial: string) {
    if (!keyMaterial) throw new Error("Identity fingerprint key is required");
  }
  forDocument(document: string): string {
    return createHmac("sha256", this.keyMaterial).update(`ponto-helo:identity:v1:${document.replace(/\D/g, "")}`).digest("hex");
  }
}
