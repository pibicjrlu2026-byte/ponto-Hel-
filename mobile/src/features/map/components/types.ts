import type { SafePoint } from "@/features/points/domain/types";
import type { Coordinates } from "@/shared/geo/geo";
import type { Bounds } from "../domain/framing";
import { currentTerritory } from "@/shared/config/territory";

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
  /** Toque no marcador de um ponto: abre os detalhes (issue #186). */
  onSelectPoint?: (point: SafePoint) => void;
  /** A câmera parou: o pedaço do mapa que está na tela. */
  onView?: (view: Bounds) => void;
  /** Cada número novo leva o mapa de volta para a pessoa. */
  recenter?: number;
};

const territory = currentTerritory();

/** Centro do território do build (territorios.json, issue #119), usado até a localização chegar. */
export const INITIAL_CENTER: Coordinates = { latitude: territory.center.lat, longitude: territory.center.lng };

export const ZOOM = { city: territory.zoom.app, person: 15, following: 17 } as const;
export const CAMERA_MS = { follow: 500, frame: 600 } as const;
export const ROUTE_LINE = { outline: 8, line: 5 } as const;

/** Linha a desenhar: a rota do modo GPS ou, sem ela, a reta até o ponto mais próximo. */
export function lineToDraw({ me, nearest, route }: Pick<MapCanvasProps, "me" | "nearest" | "route">): Coordinates[] {
  if (route?.length) return [...route];
  return me && nearest ? [me, nearest] : [];
}
