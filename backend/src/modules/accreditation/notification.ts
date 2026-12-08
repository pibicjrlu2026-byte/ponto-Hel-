import type { PushMessage } from "../devices/ports.js";
import type { DecisionStatus } from "./decision.js";

/** Sem o motivo no push (aparece na tela bloqueada); ele fica em "Meu estabelecimento". */
export function decisionMessage(status: DecisionStatus): PushMessage {
  return status === "liberado"
    ? { title: "Cadastro aprovado", body: "Seu ponto foi aprovado. Faça a formação para aparecer no mapa.", data: { type: "point_decision" } }
    : { title: "Cadastro não aprovado", body: "Veja o motivo em Meu estabelecimento.", data: { type: "point_decision" } };
}
