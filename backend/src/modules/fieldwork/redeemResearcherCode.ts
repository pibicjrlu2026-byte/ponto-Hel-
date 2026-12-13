import type { ProfileRepository } from "../account/ports.js";
import { FieldworkRejectedError } from "./fieldworkError.js";
import type { ResearcherCodeStore } from "./researcherCodePorts.js";

/**
 * Estudante do projeto vira pesquisadora com o código que a coordenação passa
 * (sem esperar um admin aprovar). Só contas pessoais; estabelecimento não.
 */
export class RedeemResearcherCode {
  constructor(
    private readonly codes: ResearcherCodeStore,
    private readonly profiles: ProfileRepository,
    private readonly clock: { now(): number },
  ) {}

  async execute(uid: string, code: unknown): Promise<{ granted: true; already: boolean }> {
    const profile = await this.profiles.get(uid);
    if (!profile || profile.role !== "user") throw new FieldworkRejectedError("not_personal_account");
    const result = await this.codes.redeem(uid, profile.name, code, this.clock.now());
    if (result === "invalid") throw new FieldworkRejectedError("wrong_code");
    if (result === "not_personal_account") throw new FieldworkRejectedError("not_personal_account");
    return { granted: true, already: result === "already" };
  }
}
