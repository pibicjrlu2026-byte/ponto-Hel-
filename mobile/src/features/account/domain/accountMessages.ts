/** Textos de "Excluir minha conta" e "Limpar meu histórico" (issue #147). */
export const DELETE_CONFIRM = {
  title: "Excluir conta?",
  message: "Sua conta, seus contatos, convites e aparelhos serão apagados, e seus alertas ficam sem nada que leve a você. Isso não pode ser desfeito.",
  confirmLabel: "Excluir",
} as const;

export const CLEAR_HISTORY_CONFIRM = {
  title: "Limpar meu histórico?",
  message: "Os alertas que você enviou ficam sem seu nome, sua localização e o trajeto. Os alertas em andamento são encerrados. Isso não pode ser desfeito.",
  confirmLabel: "Limpar",
} as const;

export const HISTORY_CLEARED = "Histórico apagado.";

/** Status 0 = sem conexão (shared/api/client). */
const NETWORK_ERROR_STATUS = 0;

/** Erro da API ao excluir ou limpar: nada foi apagado pela metade, dá para tentar de novo. */
export function accountActionError(e: unknown): string {
  const status = typeof e === "object" && e !== null && "status" in e ? (e as { status: unknown }).status : undefined;
  if (status === NETWORK_ERROR_STATUS) return "Sem conexão com a internet. Tente de novo.";
  return "Não foi possível concluir agora. Tente de novo em instantes.";
}

export const LOGOUT_CONFIRM = {
  title: "Sair da conta?",
  message: "Se houver um alerta em andamento, ele é cancelado. Para entrar de novo você vai precisar do seu documento e da senha.",
  confirmLabel: "Sair",
} as const;

const WRONG_PASSWORD = new Set(["auth/wrong-password", "auth/invalid-credential", "auth/invalid-login-credentials"]);

/** Erro ao trocar a senha (a atual é conferida antes de gravar a nova). */
export function passwordChangeError(e: unknown): string {
  const code = typeof e === "object" && e !== null && "code" in e ? String((e as { code: unknown }).code) : "";
  if (WRONG_PASSWORD.has(code)) return "A senha atual não confere.";
  if (code === "auth/weak-password") return "Escolha uma senha mais forte, com letras e números.";
  if (code === "auth/too-many-requests") return "Muitas tentativas. Aguarde alguns minutos e tente de novo.";
  if (code === "auth/network-request-failed") return "Sem conexão com a internet. Tente de novo.";
  return "Não foi possível trocar a senha agora. Tente de novo em instantes.";
}

/** Primeiro problema do formulário de troca de senha, ou null. */
export function passwordChangeProblem(current: string, next: string, repeat: string, rule: (p: string) => string | null): string | null {
  if (!current) return "Digite sua senha atual.";
  const weak = rule(next);
  if (weak) return weak;
  if (next === current) return "A senha nova precisa ser diferente da atual.";
  return next === repeat ? null : "As senhas novas não são iguais.";
}
