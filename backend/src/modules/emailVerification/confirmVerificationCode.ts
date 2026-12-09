import type { Clock } from "../../shared/clock.js";
import { maskEmail } from "../passwordReset/recovery.js";
import { EmailVerificationRejectedError } from "./emailVerificationError.js";
import type { EmailVerificationStore } from "./ports.js";
import { decideConfirmation, parseCode } from "./verificationCode.js";

export type EmailVerified = { verified: true; email: string };

/**
 * Confere o código. Certo: a conta fica marcada como confirmada e o e-mail vira
 * o de recuperação (issue #154). Errado: conta uma tentativa (até 5).
 */
export class ConfirmVerificationCode {
  constructor(
    private readonly store: EmailVerificationStore,
    private readonly clock: Clock,
  ) {}

  async execute(uid: string, value: unknown): Promise<EmailVerified> {
    const code = parseCode(value);
    if (!code) throw new EmailVerificationRejectedError("invalid_code");
    const now = this.clock.now();
    const decision = await this.store.resolvePending(uid, (pending) => decideConfirmation(pending, code, now));
    if (decision.outcome !== "verified") throw new EmailVerificationRejectedError(decision.outcome);
    return { verified: true, email: maskEmail(decision.email) };
  }
}
