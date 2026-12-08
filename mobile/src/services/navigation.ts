import { Linking } from "react-native";
import type { Coordinates } from "@/domain/geo";

/** URL universal do Google Maps com rota a pé; abre o app se estiver instalado. */
export function walkingDirectionsUrl({ latitude, longitude }: Coordinates): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}&travelmode=walking`;
}

/**
 * Abre a navegação a pé do app Google Maps (sem custo de Routes API).
 * Se o intent nativo não estiver disponível, cai para a URL universal.
 */
export async function openWalkingNavigation(target: Coordinates): Promise<void> {
  const intent = `google.navigation:q=${target.latitude},${target.longitude}&mode=w`;
  try {
    await Linking.openURL(intent);
  } catch {
    await Linking.openURL(walkingDirectionsUrl(target));
  }
}
