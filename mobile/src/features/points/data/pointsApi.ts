import { apiRequest } from "@/shared/api/client";
import { currentTerritory } from "@/shared/config/territory";
import type { TrainingBadge } from "@/features/training/domain/types";
import { parseSchedule } from "@/shared/schedule/weeklySchedule";
import type { PointsQuery, SafePointsSource } from "../domain/ports";
import { PROXIMITY, roundForPrivacy, searchRadii, widenUntilEnough } from "../domain/proximity";
import type { SafePoint } from "../domain/types";

type ApiPoint = { id: string; name: string; activity: string | null; address: string | null; hours: string | null; schedule?: unknown; phone?: string | null; lat: number; lng: number; training?: TrainingBadge | null };

/**
 * Caminho da consulta. Com a posição: arredondada (cerca de 100 m) e com raio,
 * e a API devolve do mais perto ao mais longe. Sem a posição: a lista do território.
 */
export function pointsPath({ near }: PointsQuery, radiusKm: number | null): string {
  const params = new URLSearchParams({ limite: String(PROXIMITY.pageSize) });
  if (near) {
    const { latitude, longitude } = roundForPrivacy(near);
    params.set("lat", String(latitude));
    params.set("lng", String(longitude));
    if (radiusKm !== null) params.set("raio_km", String(radiusKm));
  }
  return `/api/points?${params.toString()}`;
}

const toSafePoint = (p: ApiPoint): SafePoint => ({
  id: p.id,
  name: p.name,
  activity: p.activity,
  address: p.address,
  hours: p.hours,
  schedule: parseSchedule(p.schedule),
  phone: p.phone ?? null,
  latitude: p.lat,
  longitude: p.lng,
  training: p.training ?? null,
});

async function fetchPage(query: PointsQuery, radiusKm: number | null): Promise<SafePoint[]> {
  const { points } = await apiRequest<{ points: ApiPoint[] }>(pointsPath(query, radiusKm));
  return points.map(toSafePoint);
}

/**
 * Pontos visíveis pela API (aprovados e com formação válida), com cache na CDN.
 * Em volta dela: 10 km se vierem poucos, o raio do território; sem nenhum, todos.
 */
export function createApiPointsSource(territoryRadiusKm: () => number = () => currentTerritory().areaRadiusKm): SafePointsSource {
  return async (query = { near: null }) => {
    if (!query.near) return fetchPage(query, null);
    return widenUntilEnough((radiusKm) => fetchPage(query, radiusKm), searchRadii(territoryRadiusKm()));
  };
}

export const fetchPointsFromApi: SafePointsSource = createApiPointsSource();
