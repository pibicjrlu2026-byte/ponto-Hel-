import Constants from "expo-constants";

const DEFAULT_API_URL = "https://ponto-helo-api.vercel.app";

/** Endereço da API (Vercel). Pode ser trocado por EXPO_PUBLIC_API_URL no build. */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || DEFAULT_API_URL).replace(/\/$/, "");

export type MapProvider = "google" | "osm";

/** Google Maps quando o build tem a chave; senão, OpenStreetMap (sem chave). Definido em app.config.ts. */
/** Chave da Maps JavaScript API para o app web (restrita ao domínio do site; vazia = OpenStreetMap). */
export function googleMapsWebKey(): string {
  return process.env.EXPO_PUBLIC_GOOGLE_MAPS_WEB_KEY?.trim() ?? "";
}

export function mapProvider(): MapProvider {
  return Constants.expoConfig?.extra?.mapProvider === "google" ? "google" : "osm";
}
