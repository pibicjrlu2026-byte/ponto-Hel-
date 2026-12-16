import { Linking, Platform } from "react-native";
import { isValidCoordinates, type Coordinates } from "@/shared/geo/geo";
import { confirmDialog } from "@/shared/ui/confirm";

/** URL universal do Google Maps com rota a pé: abre o app se instalado, senão o navegador. */
export function walkingDirectionsUrl({ latitude, longitude }: Coordinates): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}&travelmode=walking`;
}

/**
 * Endereços para abrir em outro app de mapas, do mais específico ao mais garantido.
 * Só vão as coordenadas, nunca o nome do ponto nem de quem pediu ajuda: o app
 * de mapas guarda o destino no histórico dele (issue #148).
 */
export function externalMapUrls(target: Coordinates): string[] {
  const { latitude: lat, longitude: lng } = target;
  // No navegador, "geo:" abre uma aba vazia sem avisar que falhou.
  if (Platform.OS === "web") return [walkingDirectionsUrl(target)];
  const native = Platform.OS === "ios" ? `maps:?daddr=${lat},${lng}&dirflg=w` : `geo:${lat},${lng}?q=${lat},${lng}`;
  return [native, walkingDirectionsUrl(target)];
}

/**
 * Abre o destino no app de mapas que estiver instalado (Google Maps, Waze,
 * OsmAnd…). `google.navigation:` sozinho falhava sem o Google Maps, por isso
 * tenta cada opção e só devolve false se nenhuma abrir; quem chama mostra a mensagem.
 */
export async function openInMapsApp(target: Coordinates): Promise<boolean> {
  if (!isValidCoordinates(target)) return false;
  for (const url of externalMapUrls(target)) {
    try {
      await Linking.openURL(url);
      return true;
    } catch {
      continue;
    }
  }
  return false;
}

export const MAPS_TRACE_WARNING =
  "O app de mapas guarda este destino no histórico dele. Só a posição vai, sem nome. Depois, dá para apagar o histórico nas configurações do app de mapas.";

export type OpenElsewhereResult = "opened" | "cancelled" | "failed";

/** Avisa que o outro app guarda histórico e só abre se a pessoa confirmar (issue #148). */
export async function openInMapsAppAfterWarning(target: Coordinates): Promise<OpenElsewhereResult> {
  const ok = await confirmDialog({ title: "Abrir em outro app?", message: MAPS_TRACE_WARNING, confirmLabel: "Abrir" });
  if (!ok) return "cancelled";
  return (await openInMapsApp(target)) ? "opened" : "failed";
}
