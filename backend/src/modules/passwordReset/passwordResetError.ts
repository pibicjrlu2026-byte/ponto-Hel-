export type PasswordResetRejection = "invalid_link" | "weak_password" | "invalid_email" | "stale_login";

export class PasswordResetRejectedError extends Error {
  constructor(readonly reason: PasswordResetRejection) {
    super(reason);
  }
}
