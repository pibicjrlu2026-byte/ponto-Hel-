import type { Fix } from "./fix.js";

/** Última leitura aceita de cada pessoa (users/{uid}/private/location). */
export interface LastLocationRepository {
  last(uid: string): Promise<Fix | null>;
  save(uid: string, fix: Fix): Promise<void>;
}
