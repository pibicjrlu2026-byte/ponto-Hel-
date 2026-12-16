import type { MyPoint, PointInput, SaveOutcome } from "./pointForm";

/**
 * Leitura e gravação do próprio ponto (issue #187): a interface fica no domínio,
 * a implementação com Firestore em data/. Os hooks recebem o repositório por parâmetro.
 */
export interface PartnerRepository {
  /** null = não há cadastro. Erro de leitura (sem internet, sem permissão) rejeita: nunca vira "não há cadastro". */
  load(uid: string): Promise<MyPoint | null>;
  /** O servidor decide pelo estado do ponto: cadastra, corrige, pede nova análise ou abre a revisão da edição. */
  save(input: PointInput): Promise<SaveOutcome>;
}
