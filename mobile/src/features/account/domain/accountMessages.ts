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
