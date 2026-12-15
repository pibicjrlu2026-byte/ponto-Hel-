import type { TrainingBadge } from "@/features/training/domain/types";
import { badgeFor, parsePointTraining } from "@/features/training/domain/visibility";
import type { Coordinates } from "@/shared/geo/geo";
import { parseSchedule, type WeeklySchedule } from "@/shared/schedule/weeklySchedule";

export type PointStatus = "pending" | "liberado" | "bloqueado";
export type PartnerPointStatus = PointStatus | "draft";

/** Ponto de acolhimento aprovado, como aparece no mapa público. */
export type SafePoint = Coordinates & {
  id: string;
  name: string;
  activity: string | null;
  address: string | null;
  hours: string | null;
  /** Horário estruturado (issue #179); quando há, o "aberto agora" usa ele em vez do texto. */
  schedule: WeeklySchedule | null;
  phone: string | null;
  /** Só pontos com formação válida aparecem no mapa; o selo diz se ela está em dia ou em atualização. */
  training: TrainingBadge | null;
};

/** points/{uid}: registro do estabelecimento; dados privados só para dona e equipe. */
export type PointDoc = {
  name: string;
  activity?: string;
  address?: string;
  phone?: string;
  hours?: string;
  employeeCountRange?: "1" | "2a5" | "6mais";
  /** [{days, open, close}], validado nas regras; lido com parseSchedule. */
  schedule?: unknown;
  lat: number;
  lng: number;
  /** Território do build em que o ponto se cadastrou (issue #119). */
  territory?: string;
  status: PointStatus;
  cnpj?: string;
  createdAt: Date;
  /** Gravado só pelo servidor ao concluir a formação básica. */
  training?: unknown;
};

/** Ponto do Firestore como aparece no mapa, ou null se a formação não estiver válida agora. */
export function visibleSafePoint(id: string, p: PointDoc, now: number): SafePoint | null {
  const training = badgeFor(parsePointTraining(p.training), now);
  if (!training) return null;
  return {
    id,
    name: p.name,
    activity: p.activity ?? null,
    address: p.address ?? null,
    hours: p.hours ?? null,
    schedule: parseSchedule(p.schedule),
    phone: p.phone ?? null,
    latitude: p.lat,
    longitude: p.lng,
    training,
  };
}
