import { teamContactText } from "@/shared/config/support";
import { DocumentId } from "./documentId";

/**
 * "Esqueceu a senha?" (issue #154). A mensagem é a mesma exista ou não a conta
 * e tenha ou não e-mail de recuperação: ninguém descobre por aqui se um documento
 * usa o app.
 */
export function resetRequestedMessage(contact?: string | null): string {
  return (
    "Se houver e-mail de recuperação nesta conta, enviamos um link para criar uma nova senha. " +
    `Ele vale por 30 minutos. Se não chegar, ${teamContactText(contact)}.`
  );
}

export const FORGOT_INTRO = "Digite seu CPF ou CNPJ. Se você cadastrou um e-mail de recuperação, enviamos um link para criar uma nova senha.";

export function resetDocumentProblem(document: string): string | null {
  return DocumentId.parse(document) ? null : "Confira o CPF ou CNPJ.";
}

const status = (e: unknown) => (typeof e === "object" && e !== null && "status" in e ? (e as { status: unknown }).status : undefined);

export function resetRequestError(e: unknown): string {
  const s = status(e);
  if (s === 0) return "Sem conexão com a internet. Tente de novo.";
  if (s === 429) return "Muitos pedidos. Aguarde alguns minutos e tente de novo.";
  if (s === 422) return "Confira o CPF ou CNPJ.";
  return `Não foi possível pedir agora. Tente de novo em instantes ou ${teamContactText()}.`;
}
