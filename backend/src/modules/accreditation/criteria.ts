/**
 * Critérios de credenciamento conferidos pela equipe antes de aprovar um ponto
 * (proposta, objetivo específico 2; issue #112). A mesma lista está no app em
 * mobile/src/features/admin/domain/criteria.ts. Para aprovar, todos são exigidos.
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

const IDS: readonly string[] = ACCREDITATION_CRITERIA.map((c) => c.id);

export const isCriterionId = (v: unknown): v is CriterionId => typeof v === "string" && IDS.includes(v);

/** Na ordem da lista e sem repetição. */
export const sortCriteria = (ids: CriterionId[]): CriterionId[] => ACCREDITATION_CRITERIA.map((c) => c.id).filter((id) => ids.includes(id));

export const allCriteriaMet = (ids: CriterionId[]) => ACCREDITATION_CRITERIA.every((c) => ids.includes(c.id));
