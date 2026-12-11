import type { QueuedVisit } from "../domain/visit";

export type InviteSender = (shopId: string) => Promise<{ email: string }>;

/**
 * Logo depois que a visita chega ao servidor, a API manda o convite ao e-mail
 * do comércio. Falhar aqui não desfaz a visita: o card permite reenviar.
 * Devolve uma frase para a tela, ou null se nenhuma visita tinha e-mail.
 */
export async function sendInvitesFor(items: QueuedVisit[], send: InviteSender): Promise<string | null> {
  const withEmail = items.filter((i) => i.data.shopEmail);
  if (withEmail.length === 0) return null;
  const sentTo: string[] = [];
  let failure: string | null = null;
  for (const item of withEmail) {
    try {
      sentTo.push((await send(item.id)).email);
    } catch (e) {
      failure = e instanceof Error && e.message ? e.message : "Não deu para enviar o convite agora.";
    }
  }
  if (failure) return `Convite por e-mail não enviado: ${failure.replace(/\.?$/, ".")} Dá para reenviar pelo card do registro.`;
  return sentTo.length === 1 ? `Convite enviado para ${sentTo[0]}.` : `${sentTo.length} convites enviados por e-mail.`;
}
