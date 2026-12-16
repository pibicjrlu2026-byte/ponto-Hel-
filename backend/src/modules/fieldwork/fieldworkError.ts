export type FieldworkRejection = "not_field_team" | "wrong_code" | "not_personal_account";

export class FieldworkRejectedError extends Error {
  constructor(readonly reason: FieldworkRejection) {
    super(reason);
  }
}
