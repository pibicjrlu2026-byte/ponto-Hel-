import type { Coordinates } from "@/shared/geo/geo";

export type PointStatus = "pending" | "liberado" | "bloqueado";

/** Ponto de acolhimento aprovado, como aparece no mapa público. */
export type SafePoint = Coordinates & {
  id: string;
  name: string;
  activity: string | null;
  address: string | null;
  hours: string | null;
  phone: string | null;
};

/** points/{uid} (espelha firebase/firestore.rules): público quando status == "liberado". */
export type PointDoc = {
  name: string;
  activity?: string;
  address?: string;
  phone?: string;
  hours?: string;
  lat: number;
  lng: number;
  status: PointStatus;
  createdAt: Date;
};

export function safePointFromDoc(id: string, p: PointDoc): SafePoint {
  return {
    id,
    name: p.name,
    activity: p.activity ?? null,
    address: p.address ?? null,
    hours: p.hours ?? null,
    phone: p.phone ?? null,
    latitude: p.lat,
    longitude: p.lng,
  };
}
