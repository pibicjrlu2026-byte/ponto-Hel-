import type { SafePoint } from "@/data/points";
import type { Coordinates } from "@/domain/geo";

/**
 * Contrato do mapa. A tela depende só dele; Google Maps e OpenStreetMap são
 * implementações trocáveis (aberto para extensão, fechado para modificação).
 */
export type MapCanvasProps = {
  me: Coordinates | null;
  points: readonly SafePoint[];
  nearest: SafePoint | null;
  /** Espaço ocupado pelos painéis sobre o mapa, para o enquadramento. */
  padding: { top: number; right: number; bottom: number; left: number };
  /** Caminho pelas ruas no modo GPS; sem ele, linha reta até o ponto mais próximo. */
  route?: readonly Coordinates[] | null;
  /** Modo GPS: o mapa acompanha a pessoa de perto. */
  follow?: boolean;
};

/** Parte alta de Maceió, usada até a localização chegar. */
export const INITIAL_CENTER: Coordinates = { latitude: -9.5605, longitude: -35.7845 };
