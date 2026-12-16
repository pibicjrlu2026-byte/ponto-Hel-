import Constants from "expo-constants";

const DEFAULT_API_URL = "https://ponto-helo-api.vercel.app";

/** Endereço da API (Vercel). Pode ser trocado por EXPO_PUBLIC_API_URL no build. */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || DEFAULT_API_URL).replace(/\/$/, "");

/** Chave da Maps JavaScript API para o app web (restrita ao domínio do site). */
export function googleMapsWebKey(): string {
  return process.env.EXPO_PUBLIC_GOOGLE_MAPS_WEB_KEY?.trim() ?? "";
}

/** O build do app tem a chave do Google Maps? Definido em app.config.ts. */
export function hasGoogleMapsKey(): boolean {
  return Constants.expoConfig?.extra?.hasGoogleMapsKey === true;
}
