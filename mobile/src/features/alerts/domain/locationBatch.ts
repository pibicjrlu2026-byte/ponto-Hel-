import { distanceInMeters, type Coordinates } from "@/shared/geo/geo";

export type Fix = { lat: number; lng: number; accuracy: number; recordedAt: number };

export type BatchOptions = { minDistanceM: number; maxSize: number; maxAgeMs: number };

/** Padrões para o trajeto durante um alerta: economiza bateria e dados. */
export const TRACKING_BATCH: BatchOptions = { minDistanceM: 25, maxSize: 10, maxAgeMs: 30_000 };

/**
 * Junta leituras de GPS em lotes: descarta as que mudaram menos que o
 * deslocamento mínimo e libera o lote quando enche ou fica velho.
 */
export class LocationBatcher {
  private pending: Fix[] = [];
  private last: Fix | null = null;

  constructor(private readonly options: BatchOptions = TRACKING_BATCH) {}

  /** Adiciona uma leitura; devolve o lote quando for hora de enviar. */
  add(fix: Fix): Fix[] | null {
    const moved = !this.last || distanceInMeters(asCoords(this.last), asCoords(fix)) >= this.options.minDistanceM;
    if (moved) {
      this.pending.push(fix);
      this.last = fix;
    }
    const first = this.pending[0];
    const full = this.pending.length >= this.options.maxSize;
    const old = first !== undefined && fix.recordedAt - first.recordedAt >= this.options.maxAgeMs;
    return full || old ? this.flush() : null;
  }

  /** Esvazia o lote (ao parar o rastreio). */
  flush(): Fix[] | null {
    if (this.pending.length === 0) return null;
    const out = this.pending;
    this.pending = [];
    return out;
  }
}

const asCoords = (f: Fix): Coordinates => ({ latitude: f.lat, longitude: f.lng });
