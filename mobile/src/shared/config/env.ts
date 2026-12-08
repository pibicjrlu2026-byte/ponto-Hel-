import Constants from "expo-constants";

const DEFAULT_API_URL = "https://ponto-helo-api.vercel.app";

/** Endereço da API (Vercel). Pode ser trocado por EXPO_PUBLIC_API_URL no build. */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || DEFAULT_API_URL).replace(/\/$/, "");

export type MapProvider = "google" | "osm";

/** Google Maps quando o build tem a chave; senão, OpenStreetMap (sem chave). Definido em app.config.ts. */
export function mapProvider(): MapProvider {
  return Constants.expoConfig?.extra?.mapProvider === "google" ? "google" : "osm";
}
