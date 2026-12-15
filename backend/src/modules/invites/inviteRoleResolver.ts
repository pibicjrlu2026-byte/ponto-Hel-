import type { AccountAccessCode } from "../accountRegistration/ports.js";

export interface InviteRoleResolver {
  resolve(value: unknown): AccountAccessCode | null;
}

/** Prefix keeps the input short while the server selects the matching rule and repository. */
export class PrefixInviteRoleResolver implements InviteRoleResolver {
  resolve(value: unknown): AccountAccessCode | null {
    if (typeof value !== "string" || value.length > 40) return null;
    const code = value.trim().toUpperCase();
    const normalized = code.replace(/[^A-Z0-9]/g, "");
    if (!/^[A-HJ-NP-Z2-9]{8}$/.test(normalized)) {
      // Previously issued 14-character codes remain redeemable until they expire.
      if (!/^[A-HJ-NP-Z2-9]{14}$/.test(normalized)) return null;
    }
    if (normalized.startsWith("PH")) return { kind: "researcher", code };
    if (normalized.startsWith("AD")) return { kind: "admin", code };
    return null;
  }
}
