import type { PushMessage } from "../devices/ports.js";
import type { DecisionStatus } from "./decision.js";

/** Sem o motivo no push (aparece na tela bloqueada); ele fica em "Meu ponto de acolhimento". */
export function decisionMessage(status: DecisionStatus): PushMessage {
  return status === "liberado"
    ? { title: "Cadastro aprovado", body: "Seu ponto foi aprovado. Faça a formação para aparecer no mapa.", data: { type: "point_decision" } }
    : { title: "Cadastro não aprovado", body: "Veja o motivo em Meu ponto de acolhimento.", data: { type: "point_decision" } };
}

/** O motivo da recusa também só aparece dentro do app. */
export function editMessage(approved: boolean): PushMessage {
  return approved
    ? { title: "Edição aprovada", body: "Os dados novos do seu ponto já valem no mapa.", data: { type: "point_decision" } }
    : { title: "Edição não aprovada", body: "O mapa continua com os dados de antes. Veja o motivo no app.", data: { type: "point_decision" } };
}
