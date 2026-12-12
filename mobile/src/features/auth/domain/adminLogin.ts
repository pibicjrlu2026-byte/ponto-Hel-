/**
 * Conta só de administração (sem CPF): entra pelo perfil "Equipe do projeto"
 * com um login de letras (ex.: "admin") no lugar do CPF. O login vira um
 * e-mail interno que não recebe mensagem; a senha é criada pela própria pessoa
 * no link de uso único.
 */
export const ADMIN_LOGIN_DOMAIN = "admin.pontohelo.invalid";
const LOGIN = /^[a-z][a-z0-9._-]{2,31}$/;
export const ADMIN_LOGIN_MAX_LENGTH = 32;

/** Tem letra: é login, não CPF. */
export const looksLikeLogin = (value: string) => /[a-z]/i.test(value);

export function parseAdminLogin(value: string): string | null {
  const login = value.trim().toLowerCase();
  return LOGIN.test(login) ? login : null;
}

export const adminLoginEmail = (login: string) => `${login}@${ADMIN_LOGIN_DOMAIN}`;
