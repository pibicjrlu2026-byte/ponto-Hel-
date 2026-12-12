import type { ProfileRepository } from "../account/ports.js";
import { FieldworkRejectedError } from "./fieldworkError.js";
import { researcherCodeMatches, type StoredResearcherCode } from "./researcherCode.js";

export interface ResearcherCodeStore {
  current(): Promise<StoredResearcherCode | null>;
  isResearcher(uid: string): Promise<boolean>;
  /** Cria researchers/{uid} e apaga o pedido pendente, se houver. */
  grant(uid: string, name: string, at: number): Promise<void>;
}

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

  /**
   * Cadastro "Sou pesquisadora": confere o código antes de criar a conta (sem
   * login; a API limita as tentativas por IP). Não diz nada além de sim/não.
   */
  async check(code: unknown): Promise<boolean> {
    const stored = await this.codes.current();
    return Boolean(stored && researcherCodeMatches(stored, code));
  }

  async execute(uid: string, code: unknown): Promise<{ granted: true; already: boolean }> {
    const profile = await this.profiles.get(uid);
    if (!profile || profile.role !== "user") throw new FieldworkRejectedError("not_personal_account");
    if (await this.codes.isResearcher(uid)) return { granted: true, already: true };
    const stored = await this.codes.current();
    if (!stored || !researcherCodeMatches(stored, code)) throw new FieldworkRejectedError("wrong_code");
    await this.codes.grant(uid, profile.name, this.clock.now());
    return { granted: true, already: false };
  }
}
