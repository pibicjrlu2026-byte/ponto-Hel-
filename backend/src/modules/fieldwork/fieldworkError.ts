export type FieldworkRejection = "not_field_team" | "shop_not_found" | "not_author" | "no_email" | "already_joined" | "rejected" | "too_soon" | "not_configured" | "send_failed" | "wrong_code" | "not_personal_account";

export class FieldworkRejectedError extends Error {
  constructor(readonly reason: FieldworkRejection) {
    super(reason);
  }
}
