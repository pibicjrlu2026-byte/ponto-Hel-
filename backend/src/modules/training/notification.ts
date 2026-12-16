import type { PushMessage } from "../devices/ports.js";

/** Fuso do projeto (Maceió), para a data do prazo sair como a pessoa espera. */
const TIME_ZONE = "America/Maceio";
const DAY_MONTH = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", timeZone: TIME_ZONE });
const HOUR = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: TIME_ZONE });

/** Para quem já tinha perdido o prazo de uma versão anterior, não há data a cumprir: o ponto só volta ao concluir. */
export function protocolUpdatedMessage(version: number, dueAt: number, now: number): PushMessage {
  const action = dueAt > now ? `Conclua até ${DAY_MONTH.format(dueAt)} às ${HOUR.format(dueAt)} para continuar no mapa.` : "Conclua a formação para voltar ao mapa.";
  return {
    title: "Formação do Ponto Helô",
    body: `Há uma formação nova ou atualizada para o seu ponto. ${action}`,
    data: { type: "training", version: String(version) },
  };
}
