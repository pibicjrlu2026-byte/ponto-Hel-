import { isValidCnpj, loginIdFromDocument, normalizedDocument } from "../authentication/documentId.js";
import type { ProfileRepository } from "../account/ports.js";
import type { CompanyDocumentStore } from "./ports.js";

export class CompanyDocumentRejectedError extends Error {
  constructor(readonly reason: "not_company" | "invalid_cnpj" | "login_mismatch" | "document_locked") {
    super(reason);
  }
}

export class UpdateCompanyDocument {
  constructor(
    private readonly profiles: ProfileRepository,
    private readonly documents: CompanyDocumentStore,
  ) {}

  async execute(uid: string, authEmail: string | null, raw: unknown): Promise<{ updated: true }> {
    const profile = await this.profiles.get(uid);
    if (!profile || profile.role !== "company") throw new CompanyDocumentRejectedError("not_company");
    if (raw !== null && raw !== "") {
      if (typeof raw !== "string" || !isValidCnpj(raw)) throw new CompanyDocumentRejectedError("invalid_cnpj");
      // O documento do ponto é sempre o do login.
      if (loginIdFromDocument(raw) !== authEmail?.toLowerCase()) throw new CompanyDocumentRejectedError("login_mismatch");
      if (await this.documents.set(uid, normalizedDocument(raw)) === "locked") {
        throw new CompanyDocumentRejectedError("document_locked");
      }
    } else {
      if (await this.documents.set(uid, null) === "locked") {
        throw new CompanyDocumentRejectedError("document_locked");
      }
    }
    return { updated: true };
  }
}
