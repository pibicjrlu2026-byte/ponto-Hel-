import { EMERGENCY_NUMBER } from "@/features/emergency/emergencyNumber";
import type { SendResult } from "./types";

/** Quanto tempo o trajeto é compartilhado depois de um pedido de ajuda. */
export const TRACKING_MINUTES = 30;

export type Notice = { title: string; message: string };

export const NO_ONE_TO_NOTIFY: Notice = {
  title: "Ninguém para avisar",
  message: `Ainda não há ponto próximo nem contato de confiança. Ligue para o ${EMERGENCY_NUMBER} se estiver em perigo.`,
};

/** O envio deu erro (sem internet, servidor fora…): nunca ficar em silêncio (issue #157). */
export const HELP_FAILED: Notice = {
  title: "Não conseguimos enviar o alerta",
  message: `Confira a internet e tente de novo. Se estiver em perigo, ligue para o ${EMERGENCY_NUMBER}.`,
};

export const HELP_FAILED_ANNOUNCEMENT = `Alerta não enviado. Tente de novo ou ligue para o ${EMERGENCY_NUMBER}.`;

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** "o ponto mais próximo e 2 contatos", para a confirmação antes de enviar. */
export function describeRecipients(hasPoint: boolean, contactCount: number, toDestination = false): string {
  const point = toDestination ? "o ponto para onde você está indo" : "o ponto mais próximo";
  const parts = [hasPoint ? point : null, contactCount ? plural(contactCount, "contato", "contatos") : null];
  return parts.filter(Boolean).join(" e ");
}

export function helpResultNotice({ sent, failed }: SendResult): Notice {
  if (sent === 0 && failed === 0) {
    return {
      title: NO_ONE_TO_NOTIFY.title,
      message: `Não encontramos ponto aprovado por perto nem contato. Ligue para o ${EMERGENCY_NUMBER} se estiver em perigo.`,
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

/** Frase curta para o leitor de tela (issue #73). */
export function helpResultAnnouncement(result: SendResult): string {
  if (result.sent === 0) return "Alerta não enviado. Ninguém para avisar.";
  return `Alerta enviado para ${plural(result.sent, "destinatário", "destinatários")}.`;
}
