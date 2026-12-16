import { EMERGENCY_NUMBER } from "@/features/emergency/emergencyNumber";
import { formatDistance } from "@/shared/geo/geo";
import type { SendResult } from "./types";

/** Quanto tempo o trajeto é compartilhado depois de um pedido de ajuda. */
export const TRACKING_MINUTES = 30;

export type Notice = { title: string; message: string };

export const NO_ONE_TO_NOTIFY: Notice = {
  title: "Ninguém para avisar",
  message: `Ainda não há ponto de acolhimento no mapa nem contato de confiança. Ligue para o ${EMERGENCY_NUMBER} se estiver em perigo.`,
};

/** Sem a posição não dá para saber qual é o ponto mais próximo; ela ainda pode escolher um. */
export const NO_POSITION: Notice = {
  title: "Falta a sua localização",
  message: `Libere a localização para avisar o ponto mais próximo, ou escolha um em "Ver pontos". Se estiver em perigo, ligue para o ${EMERGENCY_NUMBER}.`,
};

/**
 * O envio deu erro (sem internet, servidor fora…): nunca ficar em silêncio
 * (issue #157). O pedido fica guardado e sai sozinho quando a rede voltar (issue #75).
 */
export const HELP_FAILED: Notice = {
  title: "Não conseguimos enviar o alerta",
  message: `O alerta ainda não saiu. Ele fica guardado e sai sozinho quando a internet voltar. Se estiver em perigo, ligue para o ${EMERGENCY_NUMBER}.`,
};

export const HELP_FAILED_ANNOUNCEMENT = `Alerta não enviado ainda. Ele sai quando a internet voltar. Tente de novo ou ligue para o ${EMERGENCY_NUMBER}.`;

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * Acima desta distância o ponto dificilmente chega a tempo e a confirmação
 * sugere também o 190 (issue #162). Provisório: ~20 min a pé; a definir com a
 * equipe e as especialistas do projeto.
 */
export const FAR_POINT_METERS = 1_500;

/** Ponto que será avisado, como a confirmação mostra. distance em metros (null se não souber). */
export type RecipientPoint = { name: string; distance?: number | null };

/** Por que este ponto: o destino do modo GPS, o que ela escolheu na lista ou o mais próximo. */
export type PointRole = "nearest" | "chosen" | "destination";

const POINT_LABEL: Record<PointRole, string> = {
  nearest: "o ponto mais próximo",
  chosen: "o ponto que você escolheu",
  destination: "o ponto para onde você está indo",
};
const pointLabel = (role: PointRole) => POINT_LABEL[role];

/** "Padaria Central (a 4,1 km), o ponto mais próximo"; sem nome, só o papel do ponto. */
function describePoint(point: RecipientPoint | true, role: PointRole): string {
  if (point === true || !point.name.trim()) return pointLabel(role);
  const distance = point.distance != null ? ` (a ${formatDistance(point.distance)})` : "";
  return `${point.name.trim()}${distance}, ${pointLabel(role)},`;
}

/**
 * "o ponto mais próximo e 2 contatos", para a confirmação antes de enviar.
 * Com o ponto (nome e distância), diz qual é: "Padaria (a 300 m), o ponto mais próximo, e 2 contatos".
 * contactCount null: sem internet não deu para contar os contatos (issue #75).
 */
export function describeRecipients(point: RecipientPoint | boolean | null, contactCount: number | null, role: PointRole = "nearest"): string {
  const pointText = point ? describePoint(point, role) : null;
  const contacts = contactCount === null ? "os seus contatos de confiança" : contactCount ? plural(contactCount, "contato", "contatos") : null;
  if (pointText && contacts) return `${pointText} e ${contacts}`;
  return (pointText ?? contacts ?? "").replace(/,$/, "");
}

/** O ponto está longe demais para ajudar a tempo. */
export const isFarPoint = (point: RecipientPoint | null): boolean => point?.distance != null && point.distance > FAR_POINT_METERS;

/**
 * Texto da confirmação "Enviar alerta?" (issue #162): qual ponto, a que
 * distância e, se estiver longe, a sugestão de ligar também para o 190.
 */
export function helpConfirmMessage(point: RecipientPoint | null, contactCount: number | null, role: PointRole = "nearest"): string {
  const who = point && contactCount === 0 ? describePoint(point, role) : describeRecipients(point, contactCount, role);
  const base = `Vamos avisar ${who} com a sua localização.`;
  if (!isFarPoint(point)) return base;
  return `${base}\n\nEsse ponto está longe para chegar a tempo. Se estiver em perigo, ligue também para o ${EMERGENCY_NUMBER}.`;
}

export function helpResultNotice({ sent, failed }: SendResult): Notice {
  if (sent === 0 && failed === 0) {
    return {
      title: NO_ONE_TO_NOTIFY.title,
      message: `Não encontramos ponto de acolhimento no mapa nem contato de confiança. Ligue para o ${EMERGENCY_NUMBER} se estiver em perigo.`,
    };
  }
  if (failed > 0) {
    return {
      title: "Alerta enviado em parte",
      message: `${plural(sent, "enviado", "enviados")}, ${plural(failed, "falhou", "falharam")}. Ligue para o ${EMERGENCY_NUMBER} se puder.`,
    };
  }
  return {
    title: "Alerta enviado",
    message: `${plural(sent, "destinatário avisado", "destinatários avisados")}. Sua localização será compartilhada por ${TRACKING_MINUTES} minutos enquanto o app estiver aberto.`,
  };
}

/** Situação do alerta: a notícia em destaque e, embaixo, quem foi avisado e se o trajeto está saindo. */
export function activeHelpStatus(help: { pointId: string | null; pointName?: string | null; acknowledged?: boolean }, tracking: boolean): { title: string; detail: string } {
  const name = help.pointName?.trim() || "O ponto";
  const who = !help.pointId ? "Seus contatos foram avisados" : help.acknowledged ? `${name} espera você` : `${name} ainda não confirmou`;
  return { title: help.acknowledged ? "O ponto confirmou" : "Alerta enviado", detail: `${who}${tracking ? " · trajeto compartilhado" : ""}` };
}

/** Frase curta para o leitor de tela (issue #73). */
export function helpResultAnnouncement(result: SendResult): string {
  if (result.sent === 0) return "Alerta não enviado. Ninguém para avisar.";
  return `Alerta enviado para ${plural(result.sent, "destinatário", "destinatários")}.`;
}

/**
 * O que acontece se ela não justificar. "Poderá": o servidor guarda o endereço e
 * recomenda o envio; quem envia é a equipe.
 */
export const NO_REASON_WARNING = "Se você não justificar, o endereço de onde o alerta saiu fica guardado e poderá ser enviado à polícia.";
export const CANCEL_REASON_MAX = 500;
export const CANCEL_REASONS = ["Toquei sem querer", "Já estou segura", "Consegui ajuda de outra forma", "Estava testando o app"] as const;

/** Confirmação antes de cancelar (issue #146). */
export const CANCEL_CONFIRM = {
  title: "Cancelar o alerta?",
  message: `O ponto e os contatos verão que você cancelou e deixarão de ver onde você está.\n\nDepois você pode dizer o motivo. ${NO_REASON_WARNING}`,
  confirmLabel: "Cancelar alerta",
  cancelLabel: "Voltar",
} as const;

/** Resultado do cancelamento: a localização para mesmo sem internet. */
export function cancelNotice({ closed }: { closed: boolean }): Notice {
  if (closed) return { title: "Alerta cancelado", message: "Sua localização não é mais compartilhada." };
  return {
    title: "Localização parada",
    message: `Este celular parou de enviar sua localização, mas não conseguimos avisar que o alerta acabou. Tente de novo com internet. Se estiver em perigo, ligue para o ${EMERGENCY_NUMBER}.`,
  };
}
