import { Timestamp, type Firestore, type Transaction } from "firebase-admin/firestore";
import { normalizeResearcherCode, researcherCodeId, researcherCodeMatches, type StoredResearcherCode } from "../researcherCode.js";
import type { CodeRedemption } from "../researcherCodePorts.js";

export async function redeemCodeInTransaction(
  db: Firestore,
  transaction: Transaction,
  input: { uid: string; name: string; code: unknown; at: number; profileRole: unknown },
): Promise<CodeRedemption> {
  if (input.profileRole !== "user") return "not_personal_account";
  const normalized = normalizeResearcherCode(input.code);
  if (normalized.length < 8 || normalized.length > 32) return "invalid";

  const researcherRef = db.doc(`researchers/${input.uid}`);
  const adminRef = db.doc(`admins/${input.uid}`);
  const codeRef = db.doc(`researcherCodes/${researcherCodeId(normalized)}`);
  const requestRef = db.doc(`researcherRequests/${input.uid}`);
  const [researcher, admin, codeSnapshot] = await Promise.all([
    transaction.get(researcherRef),
    transaction.get(adminRef),
    transaction.get(codeRef),
  ]);
  if (admin.exists) return "not_personal_account";
  if (researcher.exists) return "already";
  const data = codeSnapshot.data();
  const stored = storedCode(codeRef.id, data);
  if (!stored || !researcherCodeMatches(stored, normalized, input.at)) return "invalid";

  transaction.update(codeRef, { state: "redeemed", usedBy: input.uid, usedByName: input.name.slice(0, 80), usedAt: Timestamp.fromMillis(input.at) });
  transaction.set(researcherRef, { name: input.name.slice(0, 80), grantedBy: "code", createdAt: Timestamp.fromMillis(input.at) });
  transaction.delete(requestRef);
  return "granted";
}

function storedCode(id: string, data: Record<string, unknown> | undefined): StoredResearcherCode | null {
  if (
    !data ||
    typeof data.salt !== "string" ||
    typeof data.hash !== "string" ||
    (data.state !== "issued" && data.state !== "redeemed" && data.state !== "revoked")
  ) {
    return null;
  }
  const expiresAt = data.expiresAt instanceof Timestamp ? data.expiresAt.toMillis() : null;
  return expiresAt === null ? null : { id, salt: data.salt, hash: data.hash, state: data.state, expiresAt };
}
