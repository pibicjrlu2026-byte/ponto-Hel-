import { documentKind, loginIdFromDocument, normalizedDocument, type DocumentKind } from "../authentication/documentId.js";
import type { Role } from "../account/ports.js";
import type { Clock } from "../../shared/clock.js";
import type { AccountAccessCode, AccountRegistrationStore } from "./ports.js";
import { RegistrationRejectedError } from "./registrationError.js";

export { RegistrationRejectedError } from "./registrationError.js";
export const CONSENT_VERSION = "2026-12";
export type { RegistrationError } from "./registrationError.js";

export type RegistrationRequest = {
  name?: unknown;
  role?: unknown;
  document?: unknown;
  consent?: unknown;
  accessCode?: unknown;
  researcherCode?: unknown;
  adminInviteCode?: unknown;
  [key: string]: unknown;
};

const ALLOWED_FIELDS = new Set(["name", "role", "document", "consent", "accessCode", "researcherCode", "adminInviteCode"]);
const DOCUMENT_POLICY: Record<Role, readonly DocumentKind[]> = { user: ["cpf"], company: ["cpf", "cnpj"] };
const validName = (value: string) => value.length > 0 && value.length <= 80 && !/[\u0000-\u001f\u007f]/.test(value);
const hasCode = (value: unknown) => value !== undefined && value !== null && value !== "";

function resolveAccessCode(input: RegistrationRequest, role: Role): AccountAccessCode | null {
  const unified = hasCode(input.accessCode);
  const legacyResearcher = hasCode(input.researcherCode);
  const legacyAdmin = hasCode(input.adminInviteCode);
  if (unified && (legacyResearcher || legacyAdmin)) throw new RegistrationRejectedError("invalid_payload");
  if (legacyResearcher && legacyAdmin) throw new RegistrationRejectedError("invalid_admin_invite");

  if (unified) {
    if (role !== "user" || typeof input.accessCode !== "string" || input.accessCode.length > 40) {
      throw new RegistrationRejectedError("invalid_access_code");
    }
    const code = input.accessCode.trim();
    const prefix = code.slice(0, 3).toUpperCase();
    if (prefix === "PH-") return { kind: "researcher", code };
    if (prefix === "AD-") return { kind: "admin", code };
    throw new RegistrationRejectedError("invalid_access_code");
  }

  if (legacyResearcher) {
    if (role !== "user" || typeof input.researcherCode !== "string" || input.researcherCode.length > 40) {
      throw new RegistrationRejectedError("invalid_researcher_code");
    }
    return { kind: "researcher", code: input.researcherCode };
  }

  if (legacyAdmin) {
    if (role !== "user" || typeof input.adminInviteCode !== "string" || input.adminInviteCode.length > 40) {
      throw new RegistrationRejectedError("invalid_admin_invite");
    }
    return { kind: "admin", code: input.adminInviteCode };
  }

  return null;
}

function documentForRole(role: Role, raw: unknown): { digits: string; kind: DocumentKind } {
  if (typeof raw !== "string") throw new RegistrationRejectedError("invalid_document");
  const kind = documentKind(raw);
  if (!kind) throw new RegistrationRejectedError("invalid_document");
  if (!DOCUMENT_POLICY[role].includes(kind)) throw new RegistrationRejectedError("role_document_mismatch");
  return { digits: normalizedDocument(raw), kind };
}

export class RegisterAccount {
  constructor(
    private readonly store: AccountRegistrationStore,
    private readonly clock: Clock,
  ) {}

  async execute(uid: string, authEmail: string | null, input: RegistrationRequest): Promise<{ registered: true }> {
    if (!input || typeof input !== "object" || Object.keys(input).some((key) => !ALLOWED_FIELDS.has(key))) {
      throw new RegistrationRejectedError("invalid_payload");
    }
    if (input.role !== "user" && input.role !== "company") throw new RegistrationRejectedError("invalid_payload");
    const role = input.role;
    const name = typeof input.name === "string" ? input.name.trim() : "";
    if (!validName(name)) throw new RegistrationRejectedError("invalid_name");
    if (input.consent !== true) throw new RegistrationRejectedError("consent_required");
    const document = documentForRole(role, input.document);
    if (!authEmail || authEmail.trim().toLowerCase() !== loginIdFromDocument(document.digits).toLowerCase()) {
      throw new RegistrationRejectedError("identity_mismatch");
    }

    await this.store.register({
      uid,
      name,
      role,
      document: document.digits,
      documentKind: document.kind,
      accessCode: resolveAccessCode(input, role),
      at: this.clock.now(),
    });
    return { registered: true };
  }
}
