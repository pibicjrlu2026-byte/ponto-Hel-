import { useEffect, useState } from "react";
import { apiRequest } from "@/shared/api/client";

/** Comércio a caminho do mapa: só nome, bairro e etapa (sem endereço nem posição). */
export type PreparingShop = { name: string; neighborhood: string | null; stage: string; label: string };

export async function fetchPreparingShops(): Promise<PreparingShop[]> {
  const { shops } = await apiRequest<{ shops: PreparingShop[] }>("/api/points/preparing");
  return Array.isArray(shops) ? shops : [];
}

/** Busca quando a lista abre; sem internet, a seção some. */
export function usePreparingShops(active: boolean, load: () => Promise<PreparingShop[]> = fetchPreparingShops): PreparingShop[] {
  const [shops, setShops] = useState<PreparingShop[]>([]);
  useEffect(() => {
    if (!active) return;
    let alive = true;
    load()
      .then((s) => alive && setShops(s))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [active, load]);
  return shops;
}
