import type { Clock } from "../../shared/clock.js";
import { maskEmail } from "../passwordReset/recovery.js";
import type { EmailVerificationStore } from "./ports.js";
import { resendWaitMs } from "./verificationCode.js";

/** email: o de recuperação, depois de confirmar, ou, se ainda não confirmou, o do código pendente (mascarado). */
export type VerificationStatus = { verified: boolean; email: string | null; resendInS: number };

/** Para a tela "Confirme seu e-mail" retomar de onde parou. */
export class GetVerificationStatus {
  constructor(
    private readonly store: EmailVerificationStore,
    private readonly clock: Clock,
  ) {}

  async execute(uid: string): Promise<VerificationStatus> {
    const current = await this.store.verification(uid);
    if (current.verified) return { verified: true, email: current.email && maskEmail(current.email), resendInS: 0 };
    const pending = await this.store.pending(uid);
    const now = this.clock.now();
    const live = pending && pending.expiresAtMs > now ? pending : null;
    return { verified: false, email: live ? maskEmail(live.email) : null, resendInS: Math.ceil(resendWaitMs(live, now) / 1000) };
  }
}
