import { createHash, timingSafeEqual } from "node:crypto";

/** Código de acesso de pesquisadora: guardado só como hash com sal (config/researcherCode). */
export type StoredResearcherCode = { salt: string; hash: string; active: boolean };

/** Sem espaços, hífens ou caixa: "ph-7k2m 9q" e "PH7K2M9Q" são o mesmo código. */
export const normalizeResearcherCode = (raw: unknown): string => (typeof raw === "string" ? raw.toUpperCase().replace(/[^A-Z0-9]/g, "") : "");

export const hashResearcherCode = (salt: string, code: string): string => createHash("sha256").update(`${salt}:${normalizeResearcherCode(code)}`).digest("hex");

export function researcherCodeMatches(stored: StoredResearcherCode, raw: unknown): boolean {
  const code = normalizeResearcherCode(raw);
  if (!stored.active || code.length < 8 || code.length > 32) return false;
  const a = Buffer.from(hashResearcherCode(stored.salt, code), "hex");
  const b = Buffer.from(stored.hash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}
