import { Timestamp, type Firestore, type Transaction } from "firebase-admin/firestore";
import { adminInviteId, adminInviteMatches, type StoredAdminInvite } from "../../userAdmin/adminInvite.js";

type Redemption = "granted" | "invalid";

export async function redeemAdminInviteInTransaction(
  db: Firestore,
  transaction: Transaction,
  input: { uid: string; name: string; code: unknown; cpf: string; at: number },
): Promise<Redemption> {
  const inviteId = adminInviteId(input.code);
  const inviteRef = db.doc(`adminInvitations/${inviteId}`);
  const adminRef = db.doc(`admins/${input.uid}`);
  const researcherRef = db.doc(`researchers/${input.uid}`);
  const [inviteSnapshot, adminSnapshot, researcherSnapshot] = await Promise.all([
    transaction.get(inviteRef),
    transaction.get(adminRef),
    transaction.get(researcherRef),
  ]);
  const data = inviteSnapshot.data();
  const invite = storedInvite(inviteId, data);
  if (!invite || !adminInviteMatches(invite, input.code, input.cpf, input.at) || adminSnapshot.exists || researcherSnapshot.exists) return "invalid";

  const issuedBy = data?.issuedBy;
  if (typeof issuedBy !== "string" || !issuedBy) return "invalid";
  transaction.update(inviteRef, { state: "redeemed", redeemedBy: input.uid, redeemedByName: input.name.slice(0, 80), redeemedAt: Timestamp.fromMillis(input.at) });
  transaction.create(adminRef, {
    name: input.name.slice(0, 80),
    grantedBy: issuedBy,
    createdAt: Timestamp.fromMillis(input.at),
  });
  return "granted";
}

function storedInvite(id: string, data: Record<string, unknown> | undefined): StoredAdminInvite | null {
  if (
    !data ||
    typeof data.salt !== "string" ||
    typeof data.hash !== "string" ||
    typeof data.documentSalt !== "string" ||
    typeof data.documentHash !== "string" ||
    (data.state !== "issued" && data.state !== "redeemed" && data.state !== "revoked")
  ) {
    return null;
  }
  const expiresAt = data.expiresAt instanceof Timestamp ? data.expiresAt.toMillis() : null;
  return expiresAt === null
    ? null
    : {
        id,
        salt: data.salt,
        hash: data.hash,
        documentSalt: data.documentSalt,
        documentHash: data.documentHash,
        ...(typeof data.documentFingerprint === "string" ? { documentFingerprint: data.documentFingerprint } : {}),
        state: data.state,
        expiresAt,
      };
}
