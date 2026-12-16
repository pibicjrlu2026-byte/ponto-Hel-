export type AccreditationRejection = "not_admin" | "point_not_found" | "missing_criteria" | "missing_reason" | "missing_edit_reason" | "invalid_point" | "invalid_decision" | "not_company" | "edit_changed";

export class AccreditationRejectedError extends Error {
  constructor(readonly reason: AccreditationRejection) {
    super(reason);
  }
}
