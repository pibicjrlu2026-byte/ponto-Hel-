export type RegistrationError =
  | "invalid_payload"
  | "invalid_name"
  | "invalid_document"
  | "role_document_mismatch"
  | "identity_mismatch"
  | "consent_required"
  | "invalid_access_code"
  | "invalid_researcher_code"
  | "invalid_admin_invite"
  | "account_conflict";

export class RegistrationRejectedError extends Error {
  constructor(readonly reason: RegistrationError) {
    super(reason);
  }
}
