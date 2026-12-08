import { apiRequest } from "@/shared/api/client";
import type { TrainingBadge } from "@/features/training/domain/types";
import type { SafePoint } from "../domain/types";

type ApiPoint = { id: string; name: string; activity: string | null; address: string | null; hours: string | null; phone?: string | null; lat: number; lng: number; training?: TrainingBadge | null };

const POINTS_PAGE_SIZE = 200;

/** Pontos visíveis pela API (aprovados e com formação válida), com cache na CDN. */
export async function fetchPointsFromApi(): Promise<SafePoint[]> {
  const { points } = await apiRequest<{ points: ApiPoint[] }>(`/api/points?limite=${POINTS_PAGE_SIZE}`);
  return points.map((p) => ({
    id: p.id,
    name: p.name,
    activity: p.activity,
    address: p.address,
    hours: p.hours,
    phone: p.phone ?? null,
    latitude: p.lat,
    longitude: p.lng,
    training: p.training ?? null,
  }));
}
