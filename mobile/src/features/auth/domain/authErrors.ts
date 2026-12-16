const WRONG_LOGIN = new Set(["auth/invalid-credential", "auth/wrong-password", "auth/user-not-found", "auth/invalid-email"]);

const MESSAGES: Record<string, string> = {
  "auth/weak-password": "Senha fraca. Use pelo menos 8 caracteres, com letras e números.",
  "auth/user-disabled": "Esta conta está desativada. Fale com a equipe do projeto.",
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
  if (MESSAGES[code]) return MESSAGES[code];
  // Recusa da API (código de acesso vencido, conta com outro perfil…): o texto já diz o que corrigir.
  const api = e as { status?: unknown; message?: unknown } | null;
  if (typeof api === "object" && typeof api?.status === "number" && typeof api.message === "string") {
    if (api.status === 0) return MESSAGES["auth/network-request-failed"]!;
    if (api.status < 500 && api.message) return `${api.message.replace(/\.$/, "")}.`;
  }
  return FALLBACK;
}
