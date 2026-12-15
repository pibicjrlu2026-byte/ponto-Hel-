import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { newHumanAccessCode } from "../../shared/humanAccessCode.js";

export type ResearcherCodeState = "issued" | "redeemed" | "revoked";
export type StoredResearcherCode = { id: string; salt: string; hash: string; state: ResearcherCodeState; expiresAt: number };
export const RESEARCHER_CODE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/** Sem espaços, hífens ou caixa: "ph-7k2m 9q" e "PH7K2M9Q" são o mesmo código. */
export const normalizeResearcherCode = (raw: unknown): string => (typeof raw === "string" ? raw.toUpperCase().replace(/[^A-Z0-9]/g, "") : "");

export const hashResearcherCode = (salt: string, code: string): string => createHash("sha256").update(`${salt}:${normalizeResearcherCode(code)}`).digest("hex");

export const researcherCodeId = (raw: unknown): string =>
  createHash("sha256").update(`ponto-helo:researcher-code:v1:${normalizeResearcherCode(raw)}`).digest("hex");

export function newResearcherCode(now: number): { code: string; stored: StoredResearcherCode } {
  const code = newHumanAccessCode("PH");
  const normalized = normalizeResearcherCode(code);
  const salt = randomBytes(16).toString("hex");
  return {
    code,
    stored: {
      id: researcherCodeId(normalized),
      salt,
      hash: hashResearcherCode(salt, normalized),
      state: "issued",
      expiresAt: now + RESEARCHER_CODE_TTL_MS,
    },
  };
}

export function researcherCodeMatches(stored: StoredResearcherCode, raw: unknown, now: number): boolean {
  const code = normalizeResearcherCode(raw);
  if (stored.state !== "issued" || stored.expiresAt <= now || (code.length !== 8 && code.length !== 14)) return false;
  const a = Buffer.from(hashResearcherCode(stored.salt, code), "hex");
  const b = Buffer.from(stored.hash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}
