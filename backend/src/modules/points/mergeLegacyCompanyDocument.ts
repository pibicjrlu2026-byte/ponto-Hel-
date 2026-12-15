import { isValidCnpj, normalizedDocument } from "../authentication/documentId.js";

type DocumentData = Record<string, unknown>;

/** Returns the CNPJ to write, null when the unified record already matches. */
export function cnpjToMergeFromLegacyCompany(
  legacyCompany: DocumentData,
  establishment: DocumentData,
): string | null {
  const raw = legacyCompany.cnpj;
  if (typeof raw !== "string" || !isValidCnpj(raw)) {
    throw new Error("legacy company document has an invalid CNPJ");
  }
  const cnpj = normalizedDocument(raw);
  const current = establishment.cnpj;
  if (current !== undefined && current !== cnpj) {
    throw new Error("establishment document has a conflicting CNPJ");
  }
  return current === cnpj ? null : cnpj;
}
