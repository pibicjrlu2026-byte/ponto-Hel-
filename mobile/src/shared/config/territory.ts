import Constants from "expo-constants";

/**
 * Território do build (issue #119). Vem de backend/public/territorios.json pelo
 * app.config.ts (variável TERRITORIO no build); é a mesma configuração da API e
 * do site. Para levar o app a outro lugar, veja docs/territorio.md.
 */
export type Territory = {
  id: string;
  name: string;
  center: { lat: number; lng: number };
  zoom: { app: number; web: number };
  /** Raio em volta do centro que conta como o território; a busca de pontos amplia até ele (issue #177). */
  areaRadiusKm: number;
  alertRadiusKm: number;
  timeZone: string;
  timeZoneLabel: string;
  services: { name: string; phone: string }[];
};

/** Só se o build não trouxer o arquivo (ex.: testes). Igual ao padrão do territorios.json (há teste). */
export const FALLBACK_TERRITORY: Territory = {
  id: "maceio-parte-alta",
  name: "Parte alta de Maceió (AL)",
  center: { lat: -9.5605, lng: -35.7845 },
  zoom: { app: 13, web: 11 },
  areaRadiusKm: 25,
  alertRadiusKm: 5,
  timeZone: "America/Maceio",
  timeZoneLabel: "Horário de Maceió (UTC−3)",
  services: [
    { name: "Polícia Militar", phone: "190" },
    { name: "Central de Atendimento à Mulher", phone: "180" },
    { name: "SAMU", phone: "192" },
  ],
};

const isNumber = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** Confere o que veio do build; qualquer coisa estranha volta ao padrão. */
export function parseTerritory(raw: unknown): Territory {
  if (typeof raw !== "object" || raw === null) return FALLBACK_TERRITORY;
  const t = raw as Partial<Territory>;
  const ok =
    typeof t.id === "string" &&
    typeof t.name === "string" &&
    isNumber(t.center?.lat) &&
    isNumber(t.center?.lng) &&
    isNumber(t.zoom?.app) &&
    typeof t.timeZone === "string";
  if (!ok) return FALLBACK_TERRITORY;
  return {
    id: t.id!,
    name: t.name!,
    center: { lat: t.center!.lat, lng: t.center!.lng },
    zoom: { app: t.zoom!.app, web: isNumber(t.zoom!.web) ? t.zoom!.web : t.zoom!.app },
    areaRadiusKm: isNumber(t.areaRadiusKm) && t.areaRadiusKm > 0 ? t.areaRadiusKm : FALLBACK_TERRITORY.areaRadiusKm,
    alertRadiusKm: isNumber(t.alertRadiusKm) ? t.alertRadiusKm : FALLBACK_TERRITORY.alertRadiusKm,
    timeZone: t.timeZone!,
    timeZoneLabel: typeof t.timeZoneLabel === "string" ? t.timeZoneLabel : t.timeZone!,
    services: Array.isArray(t.services) ? t.services.filter((s) => typeof s?.name === "string" && typeof s?.phone === "string") : [],
  };
}

let cached: Territory | null = null;

export function currentTerritory(): Territory {
  cached ??= parseTerritory(Constants.expoConfig?.extra?.territory);
  return cached;
}

/** Serviços da rede local do território, fora os nacionais que o app já mostra (190 e 180). */
export function localServices(territory: Territory = currentTerritory(), shown: readonly string[] = ["190", "180"]): Territory["services"] {
  return territory.services.filter((s) => !shown.includes(s.phone));
}
