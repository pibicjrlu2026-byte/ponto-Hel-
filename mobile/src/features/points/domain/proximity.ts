import { distanceInMeters, type Coordinates } from "@/shared/geo/geo";

/**
 * Pontos por proximidade (issue #177), como num app de transporte: o app pede
 * os pontos em volta dela e não a lista inteira.
 */
export const PROXIMITY = {
  /** Primeira busca: 10 km em volta dela. */
  radiusKm: 10,
  /** Com menos que isso, amplia para o raio do território. */
  minResults: 5,
  /** Só busca de novo depois que ela anda mais que isso (não a cada leitura do GPS). */
  refetchMeters: 500,
  /** 3 casas decimais: a posição vai para a API arredondada em cerca de 100 m. */
  privacyDecimals: 3,
  /** Teto da API. */
  pageSize: 200,
} as const;

/** Arredonda a posição antes de sair do aparelho: a API não precisa saber a rua exata. */
export function roundForPrivacy(c: Coordinates, decimals: number = PROXIMITY.privacyDecimals): Coordinates {
  const factor = 10 ** decimals;
  const round = (v: number) => Math.round(v * factor) / factor;
  return { latitude: round(c.latitude), longitude: round(c.longitude) };
}

/** Raios a tentar, do menor ao maior: o de perto e, se ele for menor, o do território. */
export function searchRadii(territoryRadiusKm: number, nearKm: number = PROXIMITY.radiusKm): number[] {
  return nearKm < territoryRadiusKm ? [nearKm, territoryRadiusKm] : [territoryRadiusKm];
}

/**
 * Busca no raio menor e amplia enquanto vierem menos pontos que o mínimo. Sem
 * nenhum no maior raio, busca sem limite (null): longe de tudo ela também precisa
 * de um ponto para o alerta e para a rota.
 */
export async function widenUntilEnough<T>(fetchWithin: (radiusKm: number | null) => Promise<T[]>, radii: readonly number[], minResults: number = PROXIMITY.minResults): Promise<T[]> {
  let found: T[] = [];
  for (const radiusKm of radii) {
    found = await fetchWithin(radiusKm);
    if (found.length >= minResults) break;
  }
  return found.length ? found : fetchWithin(null);
}

/**
 * Busca de novo quando a posição chega pela primeira vez ou quando ela se
 * afasta mais que o limite da posição da última busca. Sem posição, fica com o que tem.
 */
export function shouldRefetch(anchor: Coordinates | null, next: Coordinates | null, thresholdMeters: number = PROXIMITY.refetchMeters): boolean {
  if (!next) return false;
  if (!anchor) return true;
  return distanceInMeters(anchor, next) > thresholdMeters;
}

/** Do mais perto ao mais longe; sem posição, na ordem em que vieram. */
export function sortByDistance<T extends Coordinates>(points: readonly T[], from: Coordinates | null): T[] {
  if (!from) return [...points];
  return points
    .map((p) => ({ p, d: distanceInMeters(from, p) }))
    .sort((a, b) => a.d - b.d)
    .map(({ p }) => p);
}
