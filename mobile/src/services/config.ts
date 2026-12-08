import Constants from "expo-constants";

/** Endereço da API (Vercel). Pode ser trocado por EXPO_PUBLIC_API_URL no build. */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || "https://ponto-helo-api.vercel.app").replace(/\/$/, "");

export type MapProvider = "google" | "osm";

/** Google Maps quando o build tem a chave; senão, OpenStreetMap (sem chave). */
export function mapProvider(): MapProvider {
  return Constants.expoConfig?.extra?.mapProvider === "google" ? "google" : "osm";
}

export type BuildInfo = {
  version: string;
  versionCode: number;
  commit: string;
  builtAt: string;
  runUrl: string;
  source: string;
  releases: string;
  signing: string;
};

/** Versão, commit e execução do CI que geraram este APK (transparência). */
export function buildInfo(): BuildInfo {
  const b = Constants.expoConfig?.extra?.build as Partial<BuildInfo> | undefined;
  return {
    version: b?.version ?? Constants.expoConfig?.version ?? "dev",
    versionCode: b?.versionCode ?? 0,
    commit: b?.commit ?? "local",
    builtAt: b?.builtAt ?? "local",
    runUrl: b?.runUrl ?? "",
    source: b?.source ?? "https://github.com/pibicjrlu2026-byte/ponto-Hel-",
    releases: b?.releases ?? "https://github.com/pibicjrlu2026-byte/ponto-Hel-/releases",
    signing: b?.signing ?? "",
  };
}
