import type { Clock } from "../clock.js";
import type { OpsReviewStatus, OpsReviewStore } from "./opsLog.js";

export class OpsReviewRejectedError extends Error {
  constructor(readonly reason: "invalid" | "not_found") {
    super(reason);
  }
}

const STATUSES = new Set<OpsReviewStatus>(["under_analysis", "reviewed", "ignored"]);

export class ReviewOpsEvent {
  constructor(
    private readonly store: OpsReviewStore,
    private readonly clock: Clock,
  ) {}

  async execute(reviewerUid: string, id: unknown, status: unknown): Promise<{ updated: true }> {
    if (typeof id !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(id) || typeof status !== "string" || !STATUSES.has(status as OpsReviewStatus)) {
      throw new OpsReviewRejectedError("invalid");
    }
    if (!(await this.store.updateReview(id, status as OpsReviewStatus, reviewerUid, this.clock.now()))) {
      throw new OpsReviewRejectedError("not_found");
    }
    return { updated: true };
  }
}
