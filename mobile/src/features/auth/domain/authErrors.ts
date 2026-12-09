const WRONG_LOGIN = new Set(["auth/invalid-credential", "auth/wrong-password", "auth/user-not-found", "auth/invalid-email"]);

const MESSAGES: Record<string, string> = {
  "auth/weak-password": "Senha fraca. Use pelo menos 8 caracteres, com letras e números.",
  "auth/too-many-requests": "Muitas tentativas. Aguarde alguns minutos e tente de novo.",
  "auth/network-request-failed": "Sem conexão com a internet.",
  "auth/requires-recent-login": "Por segurança, saia e entre de novo antes de excluir a conta.",
};

const FALLBACK = "Não foi possível concluir. Tente de novo.";

/**
 * Traduz o código de erro do Firebase Auth numa mensagem para a pessoa.
 * `document` é o nome do documento usado no login ("CPF" ou "CPF ou CNPJ").
 */
export function authErrorMessage(e: unknown, document = "CPF"): string {
  const code = typeof e === "object" && e && "code" in e ? String((e as { code: unknown }).code) : "";
  if (WRONG_LOGIN.has(code)) return `${document} ou senha incorretos.`;
  if (code === "auth/email-already-in-use") return "Já existe uma conta com esse documento.";
  return MESSAGES[code] ?? FALLBACK;
}
