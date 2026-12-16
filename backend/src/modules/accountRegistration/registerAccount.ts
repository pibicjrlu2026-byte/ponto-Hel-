import { documentKind, loginIdFromDocument, normalizedDocument, type DocumentKind } from "../authentication/documentId.js";
import type { Role } from "../account/ports.js";
import type { AddressLocator } from "../accreditation/ports.js";
import type { Clock } from "../../shared/clock.js";
import type { AccountAccessCode, AccountRegistrationStore } from "./ports.js";
import { RegistrationRejectedError } from "./registrationError.js";
import type { InviteRoleResolver } from "../invites/inviteRoleResolver.js";
import type { IdentityFingerprint } from "../authentication/identityFingerprint.js";

export { RegistrationRejectedError } from "./registrationError.js";
export const CONSENT_VERSION = "2026-12";
export type { RegistrationError } from "./registrationError.js";

export type RegistrationRequest = {
  name?: unknown;
  role?: unknown;
  document?: unknown;
  consent?: unknown;
  address?: unknown;
  accessCode?: unknown;
  [key: string]: unknown;
};

const ALLOWED_FIELDS = new Set(["name", "role", "document", "consent", "accessCode", "address"]);
const DOCUMENT_POLICY: Record<Role, readonly DocumentKind[]> = { user: ["cpf"], company: ["cpf", "cnpj"] };
const validName = (value: string) => value.length > 0 && value.length <= 80 && !/[\u0000-\u001f\u007f]/.test(value);
const hasCode = (value: unknown) => value !== undefined && value !== null && value !== "";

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
    private readonly inviteRoleResolver: InviteRoleResolver,
    private readonly identityFingerprint: IdentityFingerprint,
    private readonly points: { territory: string; locator: AddressLocator } | null = null,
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

    const address = typeof input.address === "string" ? input.address.trim() : "";
    if (address.length > 160 || (input.address !== undefined && typeof input.address !== "string")) throw new RegistrationRejectedError("invalid_payload");
    const point = role === "company" && this.points
      ? { address, territory: this.points.territory, coordinates: address ? await this.points.locator.execute({ address: { street: address } }).catch(() => null) : null }
      : null;

    await this.store.register({
      uid,
      name,
      role,
      document: document.digits,
      documentKind: document.kind,
      identityFingerprint: this.identityFingerprint.forDocument(document.digits),
      accessCode: this.resolveAccessCode(input, role),
      ...(point ? { point } : {}),
      at: this.clock.now(),
    });
    return { registered: true };
  }

  private resolveAccessCode(input: RegistrationRequest, role: Role): AccountAccessCode | null {
    if (!hasCode(input.accessCode)) return null;
    if (role !== "user") throw new RegistrationRejectedError("invalid_access_code");
    const resolved = this.inviteRoleResolver.resolve(input.accessCode);
    if (!resolved) throw new RegistrationRejectedError("invalid_access_code");
    return resolved;
  }
}
