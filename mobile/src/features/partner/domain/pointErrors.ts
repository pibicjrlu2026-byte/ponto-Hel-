/**
 * Mensagens claras para falhas ao carregar ou salvar o ponto (issue #178).
 * Antes tudo virava "Não foi possível salvar.".
 */

export type PointAction = "load" | "save";

/** Código do erro: do Firestore ("permission-denied"), do withTimeout ("timeout") ou "unknown". */
export function errorCode(error: unknown): string {
  if (error instanceof Error && error.message === "timeout") return "timeout";
  const code = (error as { code?: unknown } | null)?.code;
  if (typeof code === "string") return code.replace(/^firestore\//, "");
  if (error instanceof Error && /offline/i.test(error.message)) return "unavailable";
  return "unknown";
}

const OFFLINE = "Sem internet. Confira a conexão e tente de novo.";

export function pointErrorMessage(error: unknown, action: PointAction): string {
  // A API já explica o que recusou (e quando não há conexão).
  const status = (error as { status?: unknown } | null)?.status;
  if (error instanceof Error && typeof status === "number" && status < 500) return error.message;
  switch (errorCode(error)) {
    case "unavailable":
      return OFFLINE;
    case "timeout":
    case "deadline-exceeded":
      return action === "save"
        ? "A internet está lenta e o envio não foi confirmado. Confira a conexão e toque em Salvar de novo."
        : "A internet está lenta e os dados não chegaram. Confira a conexão e tente de novo.";
    case "permission-denied":
      return action === "save"
        ? "O cadastro recusou a mudança. Pode ser que a equipe já tenha analisado o ponto ou que esta não seja a conta do ponto. Volte e abra de novo."
        : "Esta conta não tem acesso aos dados do ponto. Confira se entrou com a conta do ponto.";
    case "unauthenticated":
      return "Sua sessão terminou. Entre de novo na conta.";
    case "invalid-argument":
      return "Algum dado está fora do formato. Confira os campos e tente de novo.";
    case "resource-exhausted":
      return "Muitas tentativas seguidas. Espere um pouco e tente de novo.";
    default:
      return action === "save" ? "Não foi possível salvar agora. Tente de novo em instantes." : "Não foi possível carregar os dados. Tente de novo.";
  }
}

export type LocationFailure = "denied" | "unavailable";

/** Sem GPS ou sem permissão: diz o que fazer, e a tela oferece "Tentar de novo". */
export function locationErrorMessage(failure: LocationFailure): string {
  return failure === "denied"
    ? "Sem permissão de localização. Libere nas configurações do celular e toque em Tentar de novo."
    : "Não deu para achar a localização. Ligue o GPS, fique perto de uma porta ou janela do local e toque em Tentar de novo.";
}
