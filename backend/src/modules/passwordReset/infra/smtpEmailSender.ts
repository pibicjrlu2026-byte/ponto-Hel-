import { createTransport } from "nodemailer";
import type { EmailSender } from "../ports.js";
import type { EmailMessage } from "../recovery.js";

type Transport = { sendMail(mail: { from: string } & EmailMessage): Promise<unknown> };

/**
 * Envio por SMTP (qualquer provedor: Gmail com senha de app, Brevo, Outlook...).
 * Sem custo nos planos gratuitos. O remetente vem de MAIL_FROM e deve ser
 * neutro, por exemplo `"Redefinição de senha" <conta@gmail.com>`.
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

/** Sem SMTP_URL/MAIL_FROM: nada é enviado (o pedido é ignorado e registrado no log, sem dados pessoais). */
export const disabledEmailSender: EmailSender = {
  configured: false,
  async send() {
    throw new Error("Envio de e-mail não configurado");
  },
};

export function emailSenderFromEnv(env: NodeJS.ProcessEnv = process.env): EmailSender {
  const url = env.SMTP_URL;
  const from = env.MAIL_FROM;
  if (!url || !from) return disabledEmailSender;
  return new SmtpEmailSender(createTransport(url), from);
}
