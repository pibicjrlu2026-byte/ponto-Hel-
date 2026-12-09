/** Segredo de cada ponto (pointSecrets/{pointId}): só o servidor lê; criado na primeira consulta. */
export interface PointSecrets {
  secretFor(pointId: string): Promise<Uint8Array>;
}

export interface SafetyCodeAccess {
  isApprovedPoint(pointId: string): Promise<boolean>;
  /** uid é da equipe do ponto (staff/{uid}, criado só com convite válido do ponto). */
  isStaffOf(uid: string, pointId: string): Promise<boolean>;
  /** Alerta não encerrado de fromUid para o ponto, criado a partir de sinceMs. */
  hasOpenAlert(fromUid: string, pointId: string, sinceMs: number): Promise<boolean>;
}
