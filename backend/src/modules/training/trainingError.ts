export type TrainingRejection = "no_protocol" | "version_mismatch" | "not_a_partner" | "not_admin" | "unknown_module" | "unknown_question";

export class TrainingRejectedError extends Error {
  constructor(readonly reason: TrainingRejection) {
    super(reason);
  }
}
