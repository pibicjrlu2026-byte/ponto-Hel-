import type { DocumentKind } from "../authentication/documentId.js";
import type { Role } from "../account/ports.js";

export type NewAccount = {
  uid: string;
  name: string;
  role: Role;
  document: string;
  documentKind: DocumentKind;
  researcherCode: string | null;
  at: number;
};

export interface AccountRegistrationStore {
  /** Persists the profile and consumes an optional researcher code atomically. */
  register(account: NewAccount): Promise<void>;
}

export interface CompanyDocumentStore {
  set(uid: string, cnpj: string | null): Promise<void>;
}
