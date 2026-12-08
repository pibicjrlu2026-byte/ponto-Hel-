/**
 * Critérios de credenciamento conferidos antes de aprovar um ponto (proposta,
 * objetivo específico 2; issue #112). A mesma lista está na API em
 * backend/src/modules/accreditation/criteria.ts, que confere de novo: para
 * aprovar, todos são exigidos; para bloquear, o motivo.
 */
export const ACCREDITATION_CRITERIA = [
  { id: "dados_conferidos", label: "Nome, endereço e CNPJ conferidos" },
  { id: "horario", label: "Horário de funcionamento informado" },
  { id: "telefone", label: "Telefone de contato atende" },
  { id: "local_reservado", label: "Local reservado para acolher com privacidade" },
  { id: "visita", label: "Visita da equipe feita" },
  { id: "responsavel_ciente", label: "Responsável ciente do protocolo de acolhimento" },
] as const;

export type CriterionId = (typeof ACCREDITATION_CRITERIA)[number]["id"];

export const criterionLabel = (id: string) => ACCREDITATION_CRITERIA.find((c) => c.id === id)?.label ?? id;
