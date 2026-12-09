import type { Territories } from "../../shared/territory/territory.js";
import { dayKey, monthKey } from "../../shared/territory/zonedTime.js";
import { computeTrainingStatus, type ProtocolVersionInfo } from "../training/status.js";
import { inPeriod, inTerritory, monthInPeriod, type InsightsFilter } from "./filter.js";
import type { AlertRecord, PointRecord, ShopRecord } from "./records.js";

/**
 * Base territorial exportada (issue #115). Cada conjunto tem uma lista fechada
 * de colunas: o que não está aqui não sai, mesmo que o banco tenha. Dicionário
 * de dados em docs/dados-exportacao.md.
 */
export const EXPORT_DATASETS = ["pontos", "comercios", "alertas"] as const;
export type ExportDataset = (typeof EXPORT_DATASETS)[number];
export const EXPORT_FORMATS = ["csv", "geojson"] as const;
export type ExportFormat = (typeof EXPORT_FORMATS)[number];

export const isExportDataset = (v: unknown): v is ExportDataset => EXPORT_DATASETS.includes(v as ExportDataset);
export const isExportFormat = (v: unknown): v is ExportFormat => EXPORT_FORMATS.includes(v as ExportFormat);

export const EXPORT_COLUMNS = {
  pontos: ["territorio", "situacao", "atividade", "lat", "lng", "data_cadastro", "data_credenciamento", "formacao", "versao_formacao"],
  comercios: ["territorio", "situacao", "tipo", "bairro", "horario", "tamanho_equipe", "mulheres_na_equipe", "adesao", "lat", "lng", "data_visita", "cadastrou_ponto", "credenciado"],
  alertas: ["territorio", "mes", "celula_lat", "celula_lng", "pedidos"],
} as const satisfies Record<ExportDataset, readonly string[]>;

export type Cell = string | number | null;
export type ExportRow = Record<string, Cell>;

/** Tamanho da célula dos alertas: 0,01° (~1,1 km). Nunca a coordenada do pedido. */
export const ALERT_CELL_DEG = 0.01;
/** Célula com menos pedidos que isso é somada numa linha sem localização (anonimato k). */
export const MIN_ALERTS_PER_CELL = 3;
const COORD_DECIMALS = 5;

const round = (n: number, decimals = COORD_DECIMALS) => Number(n.toFixed(decimals));
const day = (ms: number | null, timeZone: string) => (ms === null ? null : dayKey(ms, timeZone));
const yesNo = (v: boolean) => (v ? "sim" : "nao");

function pick(columns: readonly string[], values: ExportRow): ExportRow {
  return Object.fromEntries(columns.map((c) => [c, values[c] ?? null]));
}

export function pointRows(points: PointRecord[], protocol: ProtocolVersionInfo | null, territories: Territories, filter: InsightsFilter, now: number): ExportRow[] {
  return points
    .map((p) => ({ p, territory: territories.idOf(p.territory) }))
    .filter(({ p, territory }) => inTerritory(territory, filter) && inPeriod(p.createdAt, filter))
    .map(({ p, territory }) =>
      pick(EXPORT_COLUMNS.pontos, {
        territorio: territory,
        situacao: p.status,
        atividade: p.activity,
        lat: round(p.lat),
        lng: round(p.lng),
        data_cadastro: day(p.createdAt, filter.timeZone),
        data_credenciamento: day(p.accreditedAt, filter.timeZone),
        formacao: computeTrainingStatus(p.training, protocol, now).state,
        versao_formacao: p.training?.version ?? null,
      }),
    );
}

export function shopRows(shops: ShopRecord[], points: PointRecord[], territories: Territories, filter: InsightsFilter): ExportRow[] {
  const statusOf = new Map(points.map((p) => [p.id, p.status]));
  return shops
    .map((s) => ({ s, territory: territories.idOf(s.territory) }))
    .filter(({ s, territory }) => inTerritory(territory, filter) && inPeriod(s.visitedAt, filter))
    .map(({ s, territory }) =>
      pick(EXPORT_COLUMNS.comercios, {
        territorio: territory,
        situacao: s.status,
        tipo: s.shopType,
        bairro: s.neighborhood,
        horario: s.hours,
        tamanho_equipe: s.staff,
        mulheres_na_equipe: s.womenOnStaff,
        adesao: s.adhesion,
        lat: round(s.lat),
        lng: round(s.lng),
        data_visita: day(s.visitedAt, filter.timeZone),
        cadastrou_ponto: yesNo(s.pointId !== null),
        credenciado: yesNo(s.pointId !== null && statusOf.get(s.pointId) === "liberado"),
      }),
    );
}

/** Um pedido de ajuda: os documentos do mesmo pedido (ponto e contatos) contam uma vez. */
export type HelpRequest = { territory: string; createdAt: number | null; month: string | null; lat: number | null; lng: number | null; docs: AlertRecord[] };

export function helpRequests(alerts: AlertRecord[], points: PointRecord[], territories: Territories, timeZone: string): HelpRequest[] {
  const pointTerritory = new Map(points.map((p) => [p.id, territories.idOf(p.territory)]));
  const groups = new Map<string, AlertRecord[]>();
  for (const a of alerts) groups.set(a.requestKey, [...(groups.get(a.requestKey) ?? []), a]);
  return [...groups.values()].map((docs) => {
    const withCoords = docs.find((d) => d.lat !== null && d.lng !== null);
    const company = docs.find((d) => d.pointId !== null && pointTerritory.has(d.pointId));
    const createdAt = docs.find((d) => d.createdAt !== null)?.createdAt ?? null;
    const territory = company
      ? pointTerritory.get(company.pointId!)!
      : withCoords
        ? territories.at({ lat: withCoords.lat!, lng: withCoords.lng! }).id
        : territories.default.id;
    return {
      territory,
      createdAt,
      month: createdAt !== null ? monthKey(createdAt, timeZone) : (docs.find((d) => d.createdMonth)?.createdMonth ?? null),
      lat: withCoords?.lat ?? null,
      lng: withCoords?.lng ?? null,
      docs,
    };
  });
}

export function requestInFilter(r: HelpRequest, filter: InsightsFilter): boolean {
  if (!inTerritory(r.territory, filter)) return false;
  return r.createdAt !== null ? inPeriod(r.createdAt, filter) : monthInPeriod(r.month, filter);
}

const cellCenter = (v: number) => round(Math.floor(v / ALERT_CELL_DEG) * ALERT_CELL_DEG + ALERT_CELL_DEG / 2, 3);

/**
 * Pedidos de ajuda por território, mês e célula de ~1 km. Nunca trajeto, nome,
 * uid ou a coordenada exata. Células com poucos pedidos viram uma linha só,
 * sem localização, para ninguém ser reconhecida pelo lugar.
 */
export function alertRows(alerts: AlertRecord[], points: PointRecord[], territories: Territories, filter: InsightsFilter): ExportRow[] {
  const counts = new Map<string, { territorio: string; mes: string | null; celula_lat: number | null; celula_lng: number | null; pedidos: number }>();
  const add = (territorio: string, mes: string | null, lat: number | null, lng: number | null, n = 1) => {
    const key = `${territorio}|${mes}|${lat}|${lng}`;
    const row = counts.get(key) ?? { territorio, mes, celula_lat: lat, celula_lng: lng, pedidos: 0 };
    row.pedidos += n;
    counts.set(key, row);
  };
  for (const r of helpRequests(alerts, points, territories, filter.timeZone).filter((r) => requestInFilter(r, filter))) {
    add(r.territory, r.month, r.lat === null ? null : cellCenter(r.lat), r.lng === null ? null : cellCenter(r.lng));
  }
  const rows = [...counts.values()];
  const result = rows.filter((row) => row.celula_lat === null || row.pedidos >= MIN_ALERTS_PER_CELL);
  const merged = new Map<string, number>();
  for (const row of rows) {
    if (row.celula_lat === null || row.pedidos >= MIN_ALERTS_PER_CELL) continue;
    const key = `${row.territorio}|${row.mes}`;
    merged.set(key, (merged.get(key) ?? 0) + row.pedidos);
  }
  // Junta as células pequenas com os pedidos já sem localização do mesmo mês.
  const unlocated = new Map(result.filter((r) => r.celula_lat === null).map((r) => [`${r.territorio}|${r.mes}`, r]));
  for (const [key, n] of merged) {
    const existing = unlocated.get(key);
    if (existing) existing.pedidos += n;
    else {
      const [territorio, mes] = key.split("|") as [string, string];
      result.push({ territorio, mes: mes === "null" ? null : mes, celula_lat: null, celula_lng: null, pedidos: n });
    }
  }
  return result
    .sort((a, b) => a.territorio.localeCompare(b.territorio) || String(a.mes).localeCompare(String(b.mes)) || (a.celula_lat ?? 99) - (b.celula_lat ?? 99) || (a.celula_lng ?? 999) - (b.celula_lng ?? 999))
    .map((row) => pick(EXPORT_COLUMNS.alertas, row));
}
