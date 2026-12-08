import { Linking, Platform } from "react-native";
import { isValidCoordinates, type Coordinates } from "@/shared/geo/geo";

const DEFAULT_LABEL = "Ponto de acolhimento";

/** URL universal do Google Maps com rota a pé: abre o app se instalado, senão o navegador. */
export function walkingDirectionsUrl({ latitude, longitude }: Coordinates): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}&travelmode=walking`;
}

/** Endereços para abrir em outro app de mapas, do mais específico ao mais garantido. */
export function externalMapUrls(target: Coordinates, label = DEFAULT_LABEL): string[] {
  const { latitude: lat, longitude: lng } = target;
  const native =
    Platform.OS === "ios" ? `maps:?daddr=${lat},${lng}&dirflg=w` : `geo:${lat},${lng}?q=${lat},${lng}(${encodeURIComponent(label)})`;
  return [native, walkingDirectionsUrl(target)];
}

/**
 * Abre o destino no app de mapas que estiver instalado (Google Maps, Waze,
 * OsmAnd…). `google.navigation:` sozinho falhava sem o Google Maps, por isso
 * tenta cada opção e só devolve false se nenhuma abrir; quem chama mostra a mensagem.
 */
export async function openInMapsApp(target: Coordinates, label?: string): Promise<boolean> {
  if (!isValidCoordinates(target)) return false;
  for (const url of externalMapUrls(target, label)) {
    try {
      await Linking.openURL(url);
      return true;
    } catch {
      continue;
    }
  }
  return false;
}
