import type { Clock } from "../../shared/clock.js";
import type { EmailSender, LoginAccounts, RecoveryStore } from "./ports.js";
import { documentKind, loginIdFromDocument, newResetToken, RESET_TOKEN_TTL_MS, resetEmail } from "./recovery.js";

/** Só para testes e log interno: a resposta HTTP é sempre a mesma. */
export type ResetRequestOutcome = "sent" | "not_configured" | "no_account" | "no_recovery_email";

export type ResetLogger = (message: string) => void;

/**
 * "Esqueceu a senha?" (issue #154). Recebe o CPF ou o CNPJ (issue #181), acha a conta pelo login
 * interno e, se ela cadastrou um e-mail de recuperação, envia um link de uso
 * único que vale 30 minutos. Quem chama nunca sabe se o documento existe nem se há
 * e-mail cadastrado: a rota responde igual em todos os casos e roda isto depois
 * da resposta.
 */
export class RequestPasswordReset {
  constructor(
    private readonly logins: LoginAccounts,
    private readonly store: RecoveryStore,
    private readonly mailer: EmailSender,
    private readonly clock: Clock,
    /** Página de redefinição (ex.: https://site/redefinir.html); null sem configuração. */
    private readonly resetPageUrl: string | null,
    private readonly log: ResetLogger = (m) => console.warn(m),
  ) {}

  async execute(document: string): Promise<ResetRequestOutcome> {
    if (!this.mailer.configured || !this.resetPageUrl) {
      this.log("[senha] pedido de redefinição ignorado: envio de e-mail não configurado (SMTP_URL, MAIL_FROM)");
      return "not_configured";
    }
    if (!documentKind(document)) return "no_account";
    const uid = await this.logins.uidForLogin(loginIdFromDocument(document));
    if (!uid) return "no_account";
    const email = await this.store.recoveryEmail(uid);
    if (!email) return "no_recovery_email";
    const { token, secretHash } = newResetToken(uid);
    await this.store.saveResetToken(uid, { secretHash, expiresAtMs: this.clock.now() + RESET_TOKEN_TTL_MS });
    // O token vai depois do #: não aparece em log de servidor nem no Referer.
    await this.mailer.send(resetEmail(email, `${this.resetPageUrl}#${token}`));
    return "sent";
  }
}
