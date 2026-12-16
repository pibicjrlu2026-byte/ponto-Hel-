/** Alerta cancelado sem justificativa, como a administração vê: de onde saiu, sem dizer quem pediu. */
export type SuspiciousCancellation = {
  id: string;
  pointName: string | null;
  alertAt: string | null;
  cancelledAt: string;
  place: { lat: number; lng: number } | null;
  address: string | null;
  review: "open" | "forwarded" | "dismissed";
};
export type CancellationDecision = Exclude<SuspiciousCancellation["review"], "open">;

export const REVIEW_LABELS: Record<SuspiciousCancellation["review"], string> = {
  open: "Recomendação: enviar o endereço à polícia",
  forwarded: "Enviado à polícia",
  dismissed: "Descartado pela equipe",
};

export const openCancellations = (items: readonly SuspiciousCancellation[]): number => items.filter((c) => c.review === "open").length;

/** Endereço, ou as coordenadas enquanto ele não foi encontrado. */
export function whereText({ address, place }: Pick<SuspiciousCancellation, "address" | "place">): string {
  return address ?? (place ? `${place.lat.toFixed(5)}, ${place.lng.toFixed(5)}` : "Local não registrado");
}

export const mapUrl = ({ lat, lng }: { lat: number; lng: number }): string => `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
