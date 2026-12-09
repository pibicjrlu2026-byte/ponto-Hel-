import { ALERT_CELL_DEG, type Cell, type ExportRow } from "./exportRows.js";

/** BOM para o Excel reconhecer UTF-8 (acentos); QGIS e LibreOffice ignoram. */
const BOM = "﻿";
/** Texto que começa assim vira fórmula na planilha (injeção de CSV). */
const FORMULA_START = /^[=+\-@\t\r]/;

function csvCell(value: Cell): string {
  if (value === null) return "";
  if (typeof value === "number") return String(value);
  const safe = FORMULA_START.test(value) ? `'${value}` : value;
  return /[",\n\r]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

/** CSV com vírgula, ponto decimal e cabeçalho; abre no QGIS (texto delimitado, colunas lat/lng) e na planilha. */
export function toCsv(columns: readonly string[], rows: ExportRow[]): string {
  const lines = [columns.join(","), ...rows.map((row) => columns.map((c) => csvCell(row[c] ?? null)).join(","))];
  return `${BOM}${lines.join("\r\n")}\r\n`;
}

type Geometry = { type: "Point"; coordinates: [number, number] } | { type: "Polygon"; coordinates: [number, number][][] };
type Feature = { type: "Feature"; geometry: Geometry; properties: ExportRow };

function geometryOf(row: ExportRow): Geometry | null {
  if (typeof row.lat === "number" && typeof row.lng === "number") return { type: "Point", coordinates: [row.lng, row.lat] };
  if (typeof row.celula_lat === "number" && typeof row.celula_lng === "number") {
    const h = ALERT_CELL_DEG / 2;
    const [lat, lng] = [row.celula_lat, row.celula_lng];
    const ring: [number, number][] = [
      [lng - h, lat - h],
      [lng + h, lat - h],
      [lng + h, lat + h],
      [lng - h, lat + h],
      [lng - h, lat - h],
    ].map(([x, y]) => [Number(x!.toFixed(4)), Number(y!.toFixed(4))]);
    return { type: "Polygon", coordinates: [ring] };
  }
  return null;
}

/**
 * GeoJSON (RFC 7946, WGS 84). Linhas sem localização (células de alerta
 * agrupadas) ficam só no CSV: o QGIS não desenha feição sem geometria.
 */
export function toGeoJson(rows: ExportRow[]): string {
  const features = rows.flatMap((properties): Feature[] => {
    const geometry = geometryOf(properties);
    return geometry ? [{ type: "Feature", geometry, properties }] : [];
  });
  return JSON.stringify({ type: "FeatureCollection", features });
}
