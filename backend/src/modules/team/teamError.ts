export type TeamRejection = "not_found" | "forbidden";

export class TeamRejectedError extends Error {
  constructor(readonly reason: TeamRejection) {
    super(reason);
  }
}
