import type { MyPoint, PointInput, SaveMode } from "./pointForm";

/**
 * Leitura e gravação do próprio ponto (issue #187): a interface fica no domínio,
 * a implementação com Firestore em data/. Os hooks recebem o repositório por parâmetro.
 */
export interface PartnerRepository {
  /** null = não há cadastro. Erro de leitura (sem internet, sem permissão) rejeita: nunca vira "não há cadastro". */
  load(uid: string): Promise<MyPoint | null>;
  /** Decide criar, editar ou só trocar o CNPJ pelo estado no servidor, não pelo que a tela carregou. */
  save(uid: string, input: PointInput): Promise<SaveMode>;
  /** Ponto bloqueado que corrigiu os dados: volta para a análise da equipe. */
  resubmit(): Promise<void>;
}
