import type { TrainingBadge } from "@/features/training/domain/types";
import { badgeFor, parsePointTraining } from "@/features/training/domain/visibility";
import type { Coordinates } from "@/shared/geo/geo";

export type PointStatus = "pending" | "liberado" | "bloqueado";

/** Ponto de acolhimento aprovado, como aparece no mapa público. */
export type SafePoint = Coordinates & {
  id: string;
  name: string;
  activity: string | null;
  address: string | null;
  hours: string | null;
  phone: string | null;
  /** Só pontos com formação válida aparecem no mapa; o selo diz se ela está em dia ou em atualização. */
  training: TrainingBadge | null;
};

/** points/{uid} (espelha firebase/firestore.rules): público quando status == "liberado". */
export type PointDoc = {
  name: string;
  activity?: string;
  address?: string;
  phone?: string;
  hours?: string;
  lat: number;
  lng: number;
  /** Território do build em que o ponto se cadastrou (issue #119). */
  territory?: string;
  status: PointStatus;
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
    phone: p.phone ?? null,
    latitude: p.lat,
    longitude: p.lng,
    training,
  };
}
