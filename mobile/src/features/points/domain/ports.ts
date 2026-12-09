import type { Coordinates } from "@/shared/geo/geo";
import type { CachedPoints } from "./pointsCache";
import type { SafePoint } from "./types";

/** near: onde ela está (sem permissão de localização, null: vale o centro do território). */
export type PointsQuery = { near: Coordinates | null };

/** De onde vêm os pontos aprovados (API com reserva no Firestore, ou um falso nos testes). */
export type SafePointsSource = (query?: PointsQuery) => Promise<SafePoint[]>;

/** Lista guardada no aparelho para o mapa funcionar sem internet (issue #75). */
export type PointsCacheStore = {
  load(): Promise<CachedPoints | null>;
  save(points: SafePoint[], now: number): Promise<void>;
};
