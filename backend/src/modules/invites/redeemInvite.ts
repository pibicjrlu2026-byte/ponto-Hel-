import type { InviteRoleResolver } from "./inviteRoleResolver.js";

export type InviteRedemption = { role: "researcher" | "admin"; already: boolean };
export type InviteRedemptionResult = "granted" | "already" | "invalid" | "not_personal_account";
export interface IInviteRepository {
  redeem(input: { uid: string; code: string; kind: "researcher" | "admin"; at: number }): Promise<InviteRedemptionResult>;
}
export class InviteRedemptionError extends Error {
  constructor(readonly reason: "wrong_code" | "not_personal_account") { super(reason); }
}

export class RedeemInvite {
  constructor(private readonly resolver: InviteRoleResolver, private readonly repository: IInviteRepository, private readonly clock: { now(): number }) {}
  async execute(uid: string, rawCode: unknown): Promise<InviteRedemption> {
    const resolved = this.resolver.resolve(rawCode);
    if (!resolved) throw new InviteRedemptionError("wrong_code");
    const result = await this.repository.redeem({ uid, code: resolved.code, kind: resolved.kind, at: this.clock.now() });
    if (result === "invalid") throw new InviteRedemptionError("wrong_code");
    if (result === "not_personal_account") throw new InviteRedemptionError("not_personal_account");
    return { role: resolved.kind, already: result === "already" };
  }
}
