import { randomInt } from "node:crypto";
import type { EmailMessage } from "../passwordReset/recovery.js";

/** Mesmo formato dos convites do app: 8 caracteres, sem 0/O e 1/I (regras de shopInvites). */
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const INVITE_CODE_LENGTH = 8;
/** As regras aceitam até 30 dias. */
export const SHOP_INVITE_TTL_MS = 29 * 24 * 60 * 60_000;
/** Reenvio do mesmo convite: no máximo um a cada 10 minutos por comércio. */
export const RESEND_COOLDOWN_MS = 10 * 60_000;

export function newInviteCode(random: (max: number) => number = randomInt): string {
  let code = "";
  for (let i = 0; i < INVITE_CODE_LENGTH; i++) code += ALPHABET[random(ALPHABET.length)];
  return code;
}

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/**
 * E-mail para o comércio cadastrado pela equipe de campo: o que fazer para
 * entrar no mapa. Vai para o comércio, não para quem pede ajuda.
 */
export function shopInviteEmail(to: string, shopName: string | null, code: string, appUrl: string): EmailMessage {
  const greeting = shopName ? `Olá, equipe do ${shopName}!` : "Olá!";
  const steps = [
    `Baixe o app Ponto Helô: ${appUrl}`,
    'Na primeira tela, escolha "Meu ponto de acolhimento" e toque em "Criar conta".',
    "Confirme o e-mail com o código de 6 números que vai chegar nesta caixa de entrada.",
    `No cadastro do ponto, digite o código de convite ${code}.`,
    "Faça a formação no app (cerca de 15 minutos). Depois da aprovação da equipe, o ponto aparece no mapa.",
  ];
  const subject = "Ponto Helô: complete o cadastro do seu ponto de acolhimento";
  const text = [
    greeting,
    "",
    "A equipe do projeto Ponto Helô visitou o seu espaço e fez o pré-cadastro dele como ponto de acolhimento para mulheres.",
    "Para terminar:",
    "",
    ...steps.map((s, i) => `${i + 1}. ${s}`),
    "",
    `Código de convite: ${code} (vale por 29 dias).`,
    "Se você não reconhece este cadastro, ignore esta mensagem.",
  ].join("\n");
  const html =
    `<p>${escapeHtml(greeting)}</p>` +
    "<p>A equipe do projeto Ponto Helô visitou o seu espaço e fez o pré-cadastro dele como ponto de acolhimento para mulheres. Para terminar:</p>" +
    `<ol>${steps.map((s) => `<li>${escapeHtml(s).replace(escapeHtml(appUrl), `<a href="${escapeHtml(appUrl)}">${escapeHtml(appUrl)}</a>`)}</li>`).join("")}</ol>` +
    `<p>Código de convite: <strong style="font-size:20px;letter-spacing:3px">${code}</strong> (vale por 29 dias).</p>` +
    "<p>Se você não reconhece este cadastro, ignore esta mensagem.</p>";
  return { to, subject, text, html };
}
