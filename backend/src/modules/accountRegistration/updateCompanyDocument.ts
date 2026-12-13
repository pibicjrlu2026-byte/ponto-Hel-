import { isValidCnpj, normalizedDocument } from "../authentication/documentId.js";
import type { ProfileRepository } from "../account/ports.js";
import type { CompanyDocumentStore } from "./ports.js";

export class CompanyDocumentRejectedError extends Error {
  constructor(readonly reason: "not_company" | "invalid_cnpj") {
    super(reason);
  }
}

export class UpdateCompanyDocument {
  constructor(
    private readonly profiles: ProfileRepository,
    private readonly documents: CompanyDocumentStore,
  ) {}

  async execute(uid: string, raw: unknown): Promise<{ updated: true }> {
    const profile = await this.profiles.get(uid);
    if (!profile || profile.role !== "company") throw new CompanyDocumentRejectedError("not_company");
    if (raw !== null && raw !== "") {
      if (typeof raw !== "string" || !isValidCnpj(raw)) throw new CompanyDocumentRejectedError("invalid_cnpj");
      await this.documents.set(uid, normalizedDocument(raw));
    } else {
      await this.documents.set(uid, null);
    }
    return { updated: true };
  }
}
