import type { Coordinates } from "./geo";
import { supabase } from "./supabase";

export type SafePoint = Coordinates & {
  id: string;
  name: string;
  activity: string | null;
  address: string | null;
};

type PublicPointRow = {
  id: string;
  name: string;
  activity: string | null;
  address: string | null;
  lat: number;
  lng: number;
};

export class PointsUnavailableError extends Error {}

/**
 * Busca os pontos de acolhimento aprovados pela função pública `get_public_points`
 * (supabase/migrations). Ela expõe só dados públicos do estabelecimento.
 */
export async function fetchSafePoints(): Promise<SafePoint[]> {
  if (!supabase) {
    throw new PointsUnavailableError(
      "Supabase não configurado. Defina EXPO_PUBLIC_SUPABASE_URL e EXPO_PUBLIC_SUPABASE_ANON_KEY.",
    );
  }
  const { data, error } = await supabase.rpc("get_public_points");
  if (error) throw new PointsUnavailableError(error.message);
  return ((data ?? []) as PublicPointRow[]).map((row) => ({
    id: row.id,
    name: row.name,
    activity: row.activity,
    address: row.address,
    latitude: row.lat,
    longitude: row.lng,
  }));
}
