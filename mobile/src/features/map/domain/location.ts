import type { Coordinates } from "@/shared/geo/geo";

/** undetermined: ainda não foi perguntado (aí o app explica antes de o sistema pedir). */
export type LocationPermission = { granted: boolean; canAskAgain: boolean; undetermined: boolean };

/**
 * De onde vem a posição dela. A tela depende só disto; o GPS do aparelho
 * (expo-location) é uma implementação, e os testes usam uma falsa.
 */
export interface LocationProvider {
  permission(): Promise<LocationPermission>;
  /** Mostra o pedido do sistema. */
  requestPermission(): Promise<LocationPermission>;
  lastKnown(): Promise<Coordinates | null>;
  current(): Promise<Coordinates>;
  /** Recebe a posição a cada mudança; devolve a função que cancela. */
  watch(listener: (c: Coordinates) => void): () => void;
  /** Liga o GPS de novo depois que a permissão foi concedida. */
  restart(): Promise<void>;
}
