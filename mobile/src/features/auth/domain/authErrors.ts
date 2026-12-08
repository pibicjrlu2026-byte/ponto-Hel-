const MESSAGES: Record<string, string> = {
  "auth/invalid-credential": "CPF ou senha incorretos.",
  "auth/wrong-password": "CPF ou senha incorretos.",
  "auth/user-not-found": "CPF ou senha incorretos.",
  "auth/invalid-email": "CPF ou senha incorretos.",
  "auth/email-already-in-use": "Já existe uma conta com esse CPF.",
  "auth/weak-password": "Senha fraca. Use pelo menos 8 caracteres, com letras e números.",
  "auth/too-many-requests": "Muitas tentativas. Aguarde alguns minutos e tente de novo.",
  "auth/network-request-failed": "Sem conexão com a internet.",
  "auth/requires-recent-login": "Por segurança, saia e entre de novo antes de excluir a conta.",
};

const FALLBACK = "Não foi possível concluir. Tente de novo.";

/** Traduz o código de erro do Firebase Auth numa mensagem para a pessoa. */
export function authErrorMessage(e: unknown): string {
  const code = typeof e === "object" && e && "code" in e ? String((e as { code: unknown }).code) : "";
  return MESSAGES[code] ?? FALLBACK;
}
