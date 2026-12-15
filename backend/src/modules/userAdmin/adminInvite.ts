import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { normalizedDocument } from "../authentication/documentId.js";
import { newHumanAccessCode } from "../../shared/humanAccessCode.js";

export type AdminInviteState = "issued" | "redeemed" | "revoked";
export type StoredAdminInvite = {
  id: string;
  salt: string;
  hash: string;
  documentSalt: string;
  documentHash: string;
  documentFingerprint?: string;
  state: AdminInviteState;
  expiresAt: number;
};

export const ADMIN_INVITE_TTL_MS = 24 * 60 * 60 * 1000;

const normalizeCode = (raw: unknown): string => (typeof raw === "string" ? raw.toUpperCase().replace(/[^A-Z0-9]/g, "") : "");
const hashCode = (salt: string, code: string) => createHash("sha256").update(`${salt}:${normalizeCode(code)}`).digest("hex");
const hashDocument = (salt: string, document: string) => createHash("sha256").update(`${salt}:${normalizedDocument(document)}`).digest("hex");

export const adminInviteId = (raw: unknown): string =>
  createHash("sha256").update(`ponto-helo:admin-invite:v1:${normalizeCode(raw)}`).digest("hex");

export function newAdminInvite(cpf: string, now: number, documentFingerprint?: string): { code: string; stored: StoredAdminInvite } {
  const code = newHumanAccessCode("AD");
  const normalized = normalizeCode(code);
  const salt = randomBytes(16).toString("hex");
  const documentSalt = randomBytes(16).toString("hex");
  return {
    code,
    stored: {
      id: adminInviteId(normalized),
      salt,
      hash: hashCode(salt, normalized),
      documentSalt,
      documentHash: hashDocument(documentSalt, cpf),
      ...(documentFingerprint ? { documentFingerprint } : {}),
      state: "issued",
      expiresAt: now + ADMIN_INVITE_TTL_MS,
    },
  };
}

export function adminInviteMatchesFingerprint(stored: StoredAdminInvite, rawCode: unknown, fingerprint: string, now: number): boolean {
  const code = normalizeCode(rawCode);
  if (stored.state !== "issued" || stored.expiresAt <= now || code.length !== 8 || !stored.documentFingerprint) return false;
  const actual = Buffer.from(hashCode(stored.salt, code), "hex");
  const expected = Buffer.from(stored.hash, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected) && stored.documentFingerprint === fingerprint;
}

export function adminInviteMatches(stored: StoredAdminInvite, rawCode: unknown, cpf: string, now: number): boolean {
  const code = normalizeCode(rawCode);
  if (stored.state !== "issued" || stored.expiresAt <= now || (code.length !== 8 && code.length !== 14)) return false;
  const codeHash = Buffer.from(hashCode(stored.salt, code), "hex");
  const expectedCodeHash = Buffer.from(stored.hash, "hex");
  const documentHash = Buffer.from(hashDocument(stored.documentSalt, cpf), "hex");
  const expectedDocumentHash = Buffer.from(stored.documentHash, "hex");
  return codeHash.length === expectedCodeHash.length
    && documentHash.length === expectedDocumentHash.length
    && timingSafeEqual(codeHash, expectedCodeHash)
    && timingSafeEqual(documentHash, expectedDocumentHash);
}
