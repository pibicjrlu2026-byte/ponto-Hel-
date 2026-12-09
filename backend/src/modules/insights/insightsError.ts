export type InsightsRejection = "not_admin" | "invalid_filter" | "invalid_link";

export class InsightsRejectedError extends Error {
  constructor(readonly reason: InsightsRejection) {
    super(reason);
  }
}
