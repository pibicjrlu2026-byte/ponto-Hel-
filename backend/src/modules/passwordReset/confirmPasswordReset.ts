import type { Clock } from "../../shared/clock.js";
import { PasswordResetRejectedError } from "./passwordResetError.js";
import type { LoginAccounts, RecoveryStore } from "./ports.js";
import { isAcceptablePassword, parseResetToken, secretMatches } from "./recovery.js";

/**
 * Página de redefinição: troca a senha com o link do e-mail. O link vale uma
 * vez só e por 30 minutos; depois da troca, as sessões abertas em outros
 * aparelhos são encerradas.
 */
export class ConfirmPasswordReset {
  constructor(
    private readonly logins: LoginAccounts,
    private readonly store: RecoveryStore,
    private readonly clock: Clock,
  ) {}

  async execute(token: unknown, password: unknown): Promise<void> {
    const parsed = parseResetToken(token);
    if (!parsed) throw new PasswordResetRejectedError("invalid_link");
    // A senha é conferida antes de gastar o link, para ela poder corrigir e tentar de novo.
    if (!isAcceptablePassword(password)) throw new PasswordResetRejectedError("weak_password");
    const now = this.clock.now();
    const taken = await this.store.takeResetToken(parsed.uid, (t) => t.expiresAtMs > now && secretMatches(parsed.secret, t.secretHash));
    if (!taken) throw new PasswordResetRejectedError("invalid_link");
    await this.logins.setPassword(parsed.uid, password);
    await this.logins.revokeSessions(parsed.uid);
  }
}
