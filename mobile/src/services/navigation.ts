import { Linking, Platform } from "react-native";
import { api } from "@/data/api";
import type { Coordinates } from "@/domain/geo";
import { straightRoute, type WalkingRoute } from "@/domain/route";

const valid = (c: Coordinates | null | undefined): c is Coordinates =>
  !!c && Number.isFinite(c.latitude) && Number.isFinite(c.longitude) && Math.abs(c.latitude) <= 90 && Math.abs(c.longitude) <= 180;

/** Rota a pé pelas ruas (API). Sem internet ou se a API falhar, linha reta. */
export async function planRoute(from: Coordinates, to: Coordinates): Promise<WalkingRoute> {
  if (!valid(from) || !valid(to)) throw new Error("Localização inválida");
  try {
    return await api.route(from, to);
  } catch {
    return straightRoute(from, to);
  }
}

/** URL universal do Google Maps com rota a pé: abre o app se instalado, senão o navegador. */
export function walkingDirectionsUrl({ latitude, longitude }: Coordinates): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}&travelmode=walking`;
}

/** Endereços para abrir em outro app de mapas, do mais específico ao mais garantido. */
export function externalMapUrls(target: Coordinates, label = "Ponto de acolhimento"): string[] {
  const { latitude: lat, longitude: lng } = target;
  const name = encodeURIComponent(label);
  return Platform.OS === "ios"
    ? [`maps:?daddr=${lat},${lng}&dirflg=w`, walkingDirectionsUrl(target)]
    : [`geo:${lat},${lng}?q=${lat},${lng}(${name})`, walkingDirectionsUrl(target)];
}

/**
 * Abre o destino em outro app de mapas (Google Maps, Waze, OsmAnd…).
 * Antes usava só `google.navigation:`, que falhava sem o Google Maps instalado
 * e deixava o erro sem tratamento. Agora tenta cada opção e só falha se
 * nenhuma abrir; quem chama mostra a mensagem.
 */
export async function openInMapsApp(target: Coordinates, label?: string): Promise<boolean> {
  if (!valid(target)) return false;
  for (const url of externalMapUrls(target, label)) {
    try {
      await Linking.openURL(url);
      return true;
    } catch {
      // tenta a próxima
    }
  }
  return false;
}
