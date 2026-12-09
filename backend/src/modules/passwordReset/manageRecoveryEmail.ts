import type { Clock } from "../../shared/clock.js";
import type { ProfileRepository } from "../account/ports.js";
import { PasswordResetRejectedError } from "./passwordResetError.js";
import type { RecoveryStore } from "./ports.js";
import { maskEmail, normalizeEmail, RECENT_LOGIN_MS } from "./recovery.js";

/** O app só recebe o e-mail mascarado (m***@g***.com), nunca inteiro. */
export type RecoveryEmailStatus = { email: string | null };

/**
 * E-mail de recuperação opcional, em Minha conta (issue #154). Trocar ou
 * remover pede login recente (ela digita a senha de novo), para quem pegar o
 * celular desbloqueado não conseguir pôr o próprio e-mail e tomar a conta.
 *
 * Estabelecimento não troca nem remove por aqui (issue #181): o e-mail dele é
 * obrigatório e confirmado, então a troca passa pelo código (SendVerificationCode
 * e ConfirmVerificationCode), e o e-mail novo só vale depois de confirmado.
 */
export class ManageRecoveryEmail {
  constructor(
    private readonly store: RecoveryStore,
    private readonly profiles: ProfileRepository,
    private readonly clock: Clock,
  ) {}

  async status(uid: string): Promise<RecoveryEmailStatus> {
    const email = await this.store.recoveryEmail(uid);
    return { email: email ? maskEmail(email) : null };
  }

  async set(uid: string, authTimeMs: number, value: unknown): Promise<RecoveryEmailStatus> {
    this.requireRecentLogin(authTimeMs);
    await this.refuseCompany(uid);
    const email = normalizeEmail(value);
    if (!email) throw new PasswordResetRejectedError("invalid_email");
    await this.store.setRecoveryEmail(uid, email);
    return { email: maskEmail(email) };
  }

  async remove(uid: string, authTimeMs: number): Promise<RecoveryEmailStatus> {
    this.requireRecentLogin(authTimeMs);
    await this.refuseCompany(uid);
    await this.store.removeRecoveryEmail(uid);
    return { email: null };
  }

  private async refuseCompany(uid: string): Promise<void> {
    if ((await this.profiles.get(uid))?.role === "company") throw new PasswordResetRejectedError("verification_required");
  }

  private requireRecentLogin(authTimeMs: number): void {
    if (!(this.clock.now() - authTimeMs <= RECENT_LOGIN_MS)) throw new PasswordResetRejectedError("stale_login");
  }
}
