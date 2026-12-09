import type { Clock } from "../../shared/clock.js";
import type { ProfileRepository } from "../account/ports.js";
import type { EmailSender } from "../passwordReset/ports.js";
import { maskEmail, normalizeEmail, RECENT_LOGIN_MS } from "../passwordReset/recovery.js";
import { EmailVerificationRejectedError } from "./emailVerificationError.js";
import type { EmailVerificationStore } from "./ports.js";
import { CODE_TTL_MS, newVerificationCode, RESEND_COOLDOWN_MS, resendWaitMs, verificationEmail } from "./verificationCode.js";

/** O app recebe só o e-mail mascarado e os prazos. */
export type CodeSent = { email: string; expiresInS: number; resendInS: number };

/**
 * Envia um código de 6 números para o e-mail do estabelecimento (issue #181).
 * Sem SMTP configurado, falha com not_configured (o app pede para tentar mais
 * tarde). Trocar um e-mail já confirmado pede login recente, como o e-mail de
 * recuperação (issue #154): quem pegar o celular desbloqueado não toma a conta.
 */
export class SendVerificationCode {
  constructor(
    private readonly profiles: ProfileRepository,
    private readonly store: EmailVerificationStore,
    private readonly mailer: EmailSender,
    private readonly clock: Clock,
    private readonly random?: (max: number) => number,
  ) {}

  async execute(uid: string, authTimeMs: number, value: unknown): Promise<CodeSent> {
    if (!this.mailer.configured) throw new EmailVerificationRejectedError("not_configured");
    if ((await this.profiles.get(uid))?.role !== "company") throw new EmailVerificationRejectedError("not_company");
    const email = normalizeEmail(value);
    if (!email) throw new EmailVerificationRejectedError("invalid_email");
    const now = this.clock.now();
    if ((await this.store.verification(uid)).verified && !(now - authTimeMs <= RECENT_LOGIN_MS)) throw new EmailVerificationRejectedError("stale_login");
    if (resendWaitMs(await this.store.pending(uid), now) > 0) throw new EmailVerificationRejectedError("too_soon");

    const { code, salt, codeHash } = newVerificationCode(this.random);
    await this.store.savePending(uid, { email, codeHash, salt, expiresAtMs: now + CODE_TTL_MS, attempts: 0, sentAtMs: now });
    try {
      await this.mailer.send(verificationEmail(email, code));
    } catch {
      await this.store.deletePending(uid);
      throw new EmailVerificationRejectedError("send_failed");
    }
    return { email: maskEmail(email), expiresInS: CODE_TTL_MS / 1000, resendInS: RESEND_COOLDOWN_MS / 1000 };
  }
}
