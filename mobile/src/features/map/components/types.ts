import type { SafePoint } from "@/features/points/domain/types";
import type { Coordinates } from "@/shared/geo/geo";

export type EdgePadding = { top: number; right: number; bottom: number; left: number };

/**
 * Contrato do mapa. A tela depende só dele; Google Maps e OpenStreetMap são
 * implementações trocáveis, escolhidas pelo build.
 */
export type MapCanvasProps = {
  me: Coordinates | null;
  points: readonly SafePoint[];
  nearest: SafePoint | null;
  /** Espaço ocupado pelos painéis sobre o mapa, para o enquadramento. */
  padding: EdgePadding;
  /** Caminho pelas ruas no modo GPS; sem ele, linha reta até o ponto mais próximo. */
  route?: readonly Coordinates[] | null;
  /** Modo GPS: o mapa acompanha a pessoa de perto. */
  follow?: boolean;
};

/** Parte alta de Maceió, usada até a localização chegar. */
export const INITIAL_CENTER: Coordinates = { latitude: -9.5605, longitude: -35.7845 };

export const ZOOM = { city: 13, person: 15, following: 17 } as const;
export const CAMERA_MS = { follow: 500, frame: 600 } as const;
export const ROUTE_LINE = { outline: 8, line: 5 } as const;

/** Linha a desenhar: a rota do modo GPS ou, sem ela, a reta até o ponto mais próximo. */
export function lineToDraw({ me, nearest, route }: Pick<MapCanvasProps, "me" | "nearest" | "route">): Coordinates[] {
  if (route?.length) return [...route];
  return me && nearest ? [me, nearest] : [];
}
