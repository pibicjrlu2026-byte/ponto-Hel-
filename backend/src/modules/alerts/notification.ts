import type { PushStyle } from "../devices/ports.js";
import type { RecipientType } from "./alert.js";

export type AlertNotification = { title: string; body: string; style: PushStyle };

/**
 * Texto neutro (issue #142): a notificação aparece na tela bloqueada, então não
 * leva o nome do app, o nome dela, o motivo nem a localização. O detalhe só
 * aparece depois de desbloquear e abrir o app. O estabelecimento recebe só
 * vibração (issue #108). O código de segurança fica só no app: ele troca a
 * cada 30 min e o push ficaria velho.
 */
export function notificationFor(toType: RecipientType): AlertNotification {
  if (toType === "company") return { title: "Novo atendimento", body: "Abra o app para ver.", style: "vibracao" };
  return { title: "Aviso importante", body: "Abra o app para ver.", style: "som" };
}
