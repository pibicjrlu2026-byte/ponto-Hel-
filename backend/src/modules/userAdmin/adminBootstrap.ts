import { isValidCpf, normalizedDocument } from "../authentication/documentId.js";
import { newAdminInvite, type StoredAdminInvite } from "./adminInvite.js";

export type AdminBootstrapResult = "issued" | "admins_exist" | "already_bootstrapped" | "pending_invite";

export interface AdminBootstrapStore {
  issueFirstAdminInvite(invite: StoredAdminInvite, at: number, shareCode?: string): Promise<AdminBootstrapResult>;
}

export class AdminBootstrapRejectedError extends Error {
  constructor(readonly reason: Exclude<AdminBootstrapResult, "issued"> | "invalid_cpf" | "invalid_operator") {
    super(reason);
  }
}

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;

export async function bootstrapFirstAdminInvite(
  rawCpf: unknown,
  operatorAccount: unknown,
  store: AdminBootstrapStore,
  now: number,
): Promise<{ code: string; expiresAt: number }> {
  if (typeof rawCpf !== "string" || rawCpf.length > 32 || !/^[\d\s()./-]+$/.test(rawCpf) || !isValidCpf(rawCpf)) {
    throw new AdminBootstrapRejectedError("invalid_cpf");
  }
  if (typeof operatorAccount !== "string" || !EMAIL.test(operatorAccount) || operatorAccount.toLowerCase().endsWith(".gserviceaccount.com")) {
    throw new AdminBootstrapRejectedError("invalid_operator");
  }

  const issued = newAdminInvite(normalizedDocument(rawCpf), now);
  const result = await store.issueFirstAdminInvite(issued.stored, now, issued.code);
  if (result !== "issued") throw new AdminBootstrapRejectedError(result);
  return { code: issued.code, expiresAt: issued.stored.expiresAt };
}
