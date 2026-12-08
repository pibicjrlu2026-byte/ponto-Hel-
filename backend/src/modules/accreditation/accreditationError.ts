export type AccreditationRejection = "not_admin" | "point_not_found" | "missing_criteria" | "missing_reason";

export class AccreditationRejectedError extends Error {
  constructor(readonly reason: AccreditationRejection) {
    super(reason);
  }
}
