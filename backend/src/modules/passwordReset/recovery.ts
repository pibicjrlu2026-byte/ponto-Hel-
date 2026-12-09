import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

/** O link de redefinição vale 30 minutos e só uma vez (issue #154). */
export const RESET_TOKEN_TTL_MS = 30 * 60_000;
/** Para trocar ou remover o e-mail de recuperação, o login precisa ser recente (senha digitada de novo). */
export const RECENT_LOGIN_MS = 5 * 60_000;
const TOKEN_BYTES = 32;
const MAX_EMAIL_LENGTH = 254;
const MAX_PASSWORD_LENGTH = 128;
export const PASSWORD_MIN = 8;

// --- CPF e login (mesma regra do app: mobile/src/features/auth/domain/cpfLogin.ts) ---

const LOGIN_DOMAIN = "cpf.pontohelo.invalid";
const LOGIN_SALT = "ponto-helo:cpf:v1";
const LOGIN_HASH_LENGTH = 40;
const CPF_DIGITS = 11;

const onlyDigits = (value: string) => value.replace(/\D/g, "");

/** Valida CPF pelos dígitos verificadores (recusa sequências como 111.111.111-11). */
export function isValidCpf(value: string): boolean {
  const cpf = onlyDigits(value);
  if (cpf.length !== CPF_DIGITS || /^(\d)\1{10}$/.test(cpf)) return false;
  const checkDigit = (len: number) => {
    let sum = 0;
    for (let i = 0; i < len; i++) sum += Number(cpf[i]) * (len + 1 - i);
    const rest = (sum * 10) % 11;
    return rest === 10 ? 0 : rest;
  };
  return checkDigit(9) === Number(cpf[9]) && checkDigit(10) === Number(cpf[10]);
}

/** Login interno do Firebase Auth derivado do CPF (resumo SHA-256 com sal). O CPF nunca é guardado. */
export function loginIdFromCpf(cpf: string): string {
  const digits = onlyDigits(cpf);
  if (!isValidCpf(digits)) throw new Error("CPF inválido");
  const hash = createHash("sha256").update(`${LOGIN_SALT}:${digits}`).digest("hex");
  return `${hash.slice(0, LOGIN_HASH_LENGTH)}@${LOGIN_DOMAIN}`;
}

// --- Senha (mesma regra do app: mobile/src/features/auth/domain/password.ts) ---

export function isAcceptablePassword(password: unknown): password is string {
  return (
    typeof password === "string" &&
    password.length >= PASSWORD_MIN &&
    password.length <= MAX_PASSWORD_LENGTH &&
    /[A-Za-z]/.test(password) &&
    /\d/.test(password)
  );
}

// --- E-mail de recuperação ---

/** Forma simples e conservadora: um @, domínio com ponto, sem espaços. */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;

export function normalizeEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return email.length <= MAX_EMAIL_LENGTH && EMAIL_PATTERN.test(email) ? email : null;
}

/** Nunca mostra o e-mail inteiro: maria@gmail.com → m***@g***.com. */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf("@");
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  const dot = domain.indexOf(".");
  return `${local.slice(0, 1)}***@${domain.slice(0, 1)}***${domain.slice(dot)}`;
}

// --- Token do link ---

export type ResetToken = { uid: string; secret: string };

const sha256 = (text: string) => createHash("sha256").update(text).digest();

/** Token = uid em base64url + "." + 32 bytes aleatórios. No banco fica só o resumo do segredo. */
export function newResetToken(uid: string): { token: string; secretHash: string } {
  const secret = randomBytes(TOKEN_BYTES).toString("base64url");
  return { token: `${Buffer.from(uid).toString("base64url")}.${secret}`, secretHash: sha256(secret).toString("hex") };
}

export function parseResetToken(token: unknown): ResetToken | null {
  if (typeof token !== "string" || token.length > 300) return null;
  const match = /^([A-Za-z0-9_-]{1,200})\.([A-Za-z0-9_-]{43})$/.exec(token);
  if (!match) return null;
  const uid = Buffer.from(match[1]!, "base64url").toString("utf8");
  return /^[A-Za-z0-9]{1,128}$/.test(uid) ? { uid, secret: match[2]! } : null;
}

export function secretMatches(secret: string, secretHash: string): boolean {
  const expected = Buffer.from(secretHash, "hex");
  const actual = sha256(secret);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

// --- Mensagem ---

const escapeAttribute = (value: string) => value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

export type EmailMessage = { to: string; subject: string; text: string; html: string };

/**
 * Texto neutro de propósito (issue #154): não cita o app, ajuda, violência nem
 * o CPF. Quem vir a caixa de entrada só lê "Redefinição de senha".
 */
export function resetEmail(to: string, link: string): EmailMessage {
  const subject = "Redefinição de senha";
  const text = [
    "Olá,",
    "",
    "Use este link para criar uma nova senha:",
    link,
    "",
    "O link vale por 30 minutos e só pode ser usado uma vez.",
    "Se você não pediu, ignore esta mensagem: nada muda.",
  ].join("\n");
  const html =
    "<p>Olá,</p>" +
    "<p>Use este link para criar uma nova senha:</p>" +
    `<p><a href="${escapeAttribute(link)}">Criar nova senha</a></p>` +
    "<p>O link vale por 30 minutos e só pode ser usado uma vez.<br>Se você não pediu, ignore esta mensagem: nada muda.</p>";
  return { to, subject, text, html };
}
