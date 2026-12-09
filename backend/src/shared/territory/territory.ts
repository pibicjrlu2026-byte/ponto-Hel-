import { distanceMeters, parseCoords, type Coords } from "../geo.js";

/**
 * Território onde o Ponto Helô funciona (issue #119). Tudo que era fixo em
 * Maceió (centro do mapa, zoom, raio do alerta, fuso, serviços da rede local)
 * vem daqui. A configuração única fica em backend/public/territorios.json e é
 * lida pela API, pelo site (fetch) e pelo app (app.config.ts, no build).
 */
export type LocalService = { name: string; phone: string };

export type Territory = {
  /** Gravado nos pontos e comércios mapeados; minúsculas, números e hífen. */
  id: string;
  name: string;
  center: Coords;
  zoom: { app: number; web: number };
  /** Raio em volta do centro que conta como o território (alertas e indicadores). */
  areaRadiusKm: number;
  /** Raio em que o servidor procura o ponto aprovado mais próximo de um alerta. */
  alertRadiusKm: number;
  /** Fuso IANA, ex.: America/Maceio. Define o "dia" dos indicadores. */
  timeZone: string;
  timeZoneLabel: string;
  services: LocalService[];
};

export type TerritoryConfig = { defaultId: string; territories: Territory[] };

const ID_PATTERN = /^[a-z0-9][a-z0-9-]{1,39}$/;
const MAX_ZOOM = 22;
const MAX_RADIUS_KM = 500;

export const isTerritoryId = (value: unknown): value is string => typeof value === "string" && ID_PATTERN.test(value);

const isText = (v: unknown, max = 120): v is string => typeof v === "string" && v.trim().length > 0 && v.length <= max;
const inRange = (v: unknown, min: number, max: number): v is number => typeof v === "number" && Number.isFinite(v) && v >= min && v <= max;

function isTimeZone(value: unknown): value is string {
  if (!isText(value, 64)) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

function parseServices(raw: unknown): LocalService[] | null {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) return null;
  const services = raw.map((s) => {
    const { name, phone } = (s ?? {}) as Record<string, unknown>;
    return isText(name, 80) && isText(phone, 20) ? { name, phone } : null;
  });
  return services.every((s) => s !== null) ? (services as LocalService[]) : null;
}

function parseTerritory(raw: unknown): Territory | null {
  if (typeof raw !== "object" || raw === null) return null;
  const t = raw as Record<string, unknown>;
  const center = parseCoords(t.center);
  const zoom = (t.zoom ?? {}) as Record<string, unknown>;
  const services = parseServices(t.services);
  if (!isTerritoryId(t.id) || !isText(t.name, 80) || !center || !services) return null;
  if (!inRange(zoom.app, 1, MAX_ZOOM) || !inRange(zoom.web, 1, MAX_ZOOM)) return null;
  if (!inRange(t.areaRadiusKm, 0.1, MAX_RADIUS_KM) || !inRange(t.alertRadiusKm, 0.1, MAX_RADIUS_KM)) return null;
  if (!isTimeZone(t.timeZone)) return null;
  return {
    id: t.id,
    name: t.name,
    center,
    zoom: { app: zoom.app, web: zoom.web },
    areaRadiusKm: t.areaRadiusKm,
    alertRadiusKm: t.alertRadiusKm,
    timeZone: t.timeZone,
    timeZoneLabel: isText(t.timeZoneLabel, 80) ? t.timeZoneLabel : t.timeZone,
    services,
  };
}

/**
 * Lê e confere o territorios.json. Qualquer erro derruba a carga inteira:
 * melhor falhar no teste do que ir para produção com o centro errado.
 */
export function parseTerritoryConfig(raw: unknown): TerritoryConfig {
  const { default: defaultId, territories } = (raw ?? {}) as Record<string, unknown>;
  if (!Array.isArray(territories) || territories.length === 0) throw new Error("territorios.json: lista de territórios vazia");
  const parsed = territories.map((t, i) => {
    const territory = parseTerritory(t);
    if (!territory) throw new Error(`territorios.json: território ${i + 1} fora do formato`);
    return territory;
  });
  const ids = new Set(parsed.map((t) => t.id));
  if (ids.size !== parsed.length) throw new Error("territorios.json: id repetido");
  if (!isTerritoryId(defaultId) || !ids.has(defaultId)) throw new Error("territorios.json: território padrão não existe");
  return { defaultId, territories: parsed };
}

/** Consultas sobre a configuração carregada. */
export class Territories {
  constructor(private readonly config: TerritoryConfig) {}

  get all(): readonly Territory[] {
    return this.config.territories;
  }

  get default(): Territory {
    return this.config.territories.find((t) => t.id === this.config.defaultId)!;
  }

  byId(id: string | null | undefined): Territory | null {
    return this.config.territories.find((t) => t.id === id) ?? null;
  }

  /** Território do registro; sem o campo (dados de antes da issue #119), o padrão. */
  idOf(recorded: unknown): string {
    return isTerritoryId(recorded) ? recorded : this.config.defaultId;
  }

  /** O território de centro mais próximo que cobre o lugar; fora de todos, o padrão. */
  at(where: Coords): Territory {
    const covering = this.config.territories
      .map((t) => ({ t, km: distanceMeters(t.center, where) / 1000 }))
      .filter(({ t, km }) => km <= t.areaRadiusKm)
      .sort((a, b) => a.km - b.km);
    return covering[0]?.t ?? this.default;
  }
}
