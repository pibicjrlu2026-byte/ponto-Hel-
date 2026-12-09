import type { Clock } from "../../shared/clock.js";
import { PasswordResetRejectedError } from "./passwordResetError.js";
import type { RecoveryStore } from "./ports.js";
import { maskEmail, normalizeEmail, RECENT_LOGIN_MS } from "./recovery.js";

/** O app só recebe o e-mail mascarado (m***@g***.com), nunca inteiro. */
export type RecoveryEmailStatus = { email: string | null };

/**
 * E-mail de recuperação opcional, em Minha conta (issue #154). Trocar ou
 * remover pede login recente (ela digita a senha de novo), para quem pegar o
 * celular desbloqueado não conseguir pôr o próprio e-mail e tomar a conta.
 */
export class ManageRecoveryEmail {
  constructor(
    private readonly store: RecoveryStore,
    private readonly clock: Clock,
  ) {}

  async status(uid: string): Promise<RecoveryEmailStatus> {
    const email = await this.store.recoveryEmail(uid);
    return { email: email ? maskEmail(email) : null };
  }

  async set(uid: string, authTimeMs: number, value: unknown): Promise<RecoveryEmailStatus> {
    this.requireRecentLogin(authTimeMs);
    const email = normalizeEmail(value);
    if (!email) throw new PasswordResetRejectedError("invalid_email");
    await this.store.setRecoveryEmail(uid, email);
    return { email: maskEmail(email) };
  }

  async remove(uid: string, authTimeMs: number): Promise<RecoveryEmailStatus> {
    this.requireRecentLogin(authTimeMs);
    await this.store.removeRecoveryEmail(uid);
    return { email: null };
  }

  private requireRecentLogin(authTimeMs: number): void {
    if (!(this.clock.now() - authTimeMs <= RECENT_LOGIN_MS)) throw new PasswordResetRejectedError("stale_login");
  }
}
