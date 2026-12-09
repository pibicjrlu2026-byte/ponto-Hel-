import type { PointTraining } from "../training/status.js";

/**
 * Registros lidos do banco para exportação e indicadores (issues #115 e #116).
 * Já chegam sem nome, CPF, telefone, endereço, texto livre nem uid de pessoa:
 * o leitor (infra) só copia os campos listados aqui.
 */

export type PointStatus = "pending" | "liberado" | "bloqueado";

export type PointRecord = {
  /** Só para cruzar com alertas e comércios; nunca sai na exportação (é o uid da dona). */
  id: string;
  status: PointStatus;
  activity: string | null;
  lat: number;
  lng: number;
  territory: string | null;
  createdAt: number | null;
  /** Última decisão "liberado" (points/{id}/decisions). */
  accreditedAt: number | null;
  training: PointTraining | null;
};

export type ShopRecord = {
  status: "pending" | "validated" | "rejected";
  shopType: string;
  neighborhood: string | null;
  hours: string;
  staff: string;
  womenOnStaff: string;
  adhesion: number;
  lat: number;
  lng: number;
  territory: string | null;
  visitedAt: number | null;
  /** Ponto ligado pelo convite; null se o comércio ainda não se cadastrou. */
  pointId: string | null;
};

/**
 * Um documento de alerta por destinatário. O mesmo pedido de ajuda gera um
 * documento para o ponto e um para cada contato; `requestKey` os agrupa.
 * Alertas anonimizados (mais de 12 meses) só têm o mês.
 */
export type AlertRecord = {
  requestKey: string;
  toType: "company" | "contact" | null;
  /** Ponto que recebeu (estabelecimento, não pessoa). */
  pointId: string | null;
  createdAt: number | null;
  createdMonth: string | null;
  lat: number | null;
  lng: number | null;
  status: string | null;
  outcomeType: string | null;
  acknowledgedAt: number | null;
  closedAt: number | null;
  /** Dos alertas anonimizados, que não guardam mais as datas. */
  minutesToClose: number | null;
};

export type ReviewRecord = { pointId: string; rating: number; createdAt: number | null };

export type TrainingResultRecord = { pointId: string; type: "concluida" | "reprovada"; at: number };

export type UsabilityProfile = "usuaria" | "estabelecimento" | "estudante";

export type UsabilityRecord = { profile: UsabilityProfile; appVersion: string | null; answers: number[]; territory: string | null; createdAt: number | null };

export type UsageRecord = { day: string; territory: string; mapOpens: number; routesStarted: number };
