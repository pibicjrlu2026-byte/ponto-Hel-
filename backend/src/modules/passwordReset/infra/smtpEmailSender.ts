import { createTransport } from "nodemailer";
import type { EmailSender } from "../ports.js";
import type { EmailMessage } from "../recovery.js";

type Transport = { sendMail(mail: { from: string } & EmailMessage): Promise<unknown> };

/**
 * Envio por SMTP (qualquer provedor: Gmail com senha de app, Brevo, Outlook...).
 * Sem custo nos planos gratuitos. MAIL_FROM troca o remetente; o nome mostrado
 * deve ser neutro, porque a usuária pode dividir a caixa de e-mail com o agressor.
 */
export class SmtpEmailSender implements EmailSender {
  readonly configured = true;

  constructor(
    private readonly transport: Transport,
    private readonly from: string,
  ) {}

  async send(message: EmailMessage): Promise<void> {
    await this.transport.sendMail({ from: this.from, ...message });
  }
}

/** Remetente padrão. O domínio precisa estar verificado no provedor (SPF e DKIM) para a mensagem sair e não cair no spam. */
export const DEFAULT_MAIL_FROM = '"Não responda" <naoresponda@pontohelo.com>';

/** Sem SMTP_URL: nada é enviado (o pedido é ignorado e registrado no log, sem dados pessoais). */
export const disabledEmailSender: EmailSender = {
  configured: false,
  async send() {
    throw new Error("Envio de e-mail não configurado");
  },
};

export function emailSenderFromEnv(env: NodeJS.ProcessEnv = process.env): EmailSender {
  const url = env.SMTP_URL;
  if (!url) return disabledEmailSender;
  return new SmtpEmailSender(createTransport(url), env.MAIL_FROM?.trim() || DEFAULT_MAIL_FROM);
}
