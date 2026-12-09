/** Forma simples e conservadora, a mesma da API: um @, domínio com ponto, sem espaços. */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;
const MAX_EMAIL_LENGTH = 254;

export const normalizeEmail = (value: string) => value.trim().toLowerCase();

export function emailProblem(value: string): string | null {
  const email = normalizeEmail(value);
  return email.length <= MAX_EMAIL_LENGTH && EMAIL_PATTERN.test(email) ? null : "Informe um e-mail válido.";
}
