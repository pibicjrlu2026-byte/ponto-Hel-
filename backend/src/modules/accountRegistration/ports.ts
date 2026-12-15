import type { DocumentKind } from "../authentication/documentId.js";
import type { Role } from "../account/ports.js";

export type NewAccount = {
  uid: string;
  name: string;
  role: Role;
  document: string;
  documentKind: DocumentKind;
  identityFingerprint?: string;
  accessCode: AccountAccessCode | null;
  at: number;
};

export type AccountAccessCode = { kind: "researcher"; code: string } | { kind: "admin"; code: string };

export interface AccountRegistrationStore {
  /** Persists the profile and consumes an optional access code atomically. */
  register(account: NewAccount): Promise<void>;
}

export interface CompanyDocumentStore {
  /** Returns `locked` when an existing CNPJ would be changed or removed. */
  set(uid: string, cnpj: string | null): Promise<"locked" | void>;
}
