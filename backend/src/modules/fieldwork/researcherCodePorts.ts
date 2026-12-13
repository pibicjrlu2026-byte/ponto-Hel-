export type CodeRedemption = "granted" | "already" | "invalid" | "not_personal_account";

export interface ResearcherCodeStore {
  /** Atomically consumes an issued code and grants researcher access. */
  redeem(uid: string, name: string, code: unknown, at: number): Promise<CodeRedemption>;
}
