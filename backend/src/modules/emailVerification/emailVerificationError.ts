export type EmailVerificationRejection =
  | "not_configured"
  | "send_failed"
  | "not_company"
  | "invalid_email"
  | "stale_login"
  | "too_soon"
  | "invalid_code"
  | "wrong_code"
  | "expired"
  | "no_code"
  | "too_many_attempts";

export class EmailVerificationRejectedError extends Error {
  constructor(readonly reason: EmailVerificationRejection) {
    super(reason);
  }
}
