import type { TrainingBadge } from "@/features/training/domain/types";
import { parseSchedule } from "@/shared/schedule/weeklySchedule";
import type { SafePoint } from "./types";

/**
 * Última lista de pontos aprovados guardada no aparelho (issue #75), para o
 * mapa funcionar sem internet. Só dados públicos dos pontos e a hora em que a
 * lista chegou: nada sobre quem usa o app.
 */
export type CachedPoints = { savedAt: number; points: SafePoint[] };

const VERSION = 1;

const str = (v: unknown): string | null => (typeof v === "string" ? v : null);
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

function parseBadge(v: unknown): TrainingBadge | null {
  const b = v as Partial<TrainingBadge> | null;
  if (!b || typeof b !== "object") return null;
  if (num(b.version) === null || str(b.completedAt) === null) return null;
  if (b.status !== "em_dia" && b.status !== "atualizacao_pendente") return null;
  return { version: b.version as number, completedAt: b.completedAt as string, status: b.status };
}

function parsePoint(v: unknown): SafePoint | null {
  const p = v as Record<string, unknown> | null;
  if (!p || typeof p !== "object") return null;
  const id = str(p.id);
  const name = str(p.name);
  const latitude = num(p.latitude);
  const longitude = num(p.longitude);
  if (!id || name === null || latitude === null || longitude === null) return null;
  return {
    id,
    name,
    activity: str(p.activity),
    address: str(p.address),
    hours: str(p.hours),
    schedule: parseSchedule(p.schedule),
    phone: str(p.phone),
    latitude,
    longitude,
    training: parseBadge(p.training),
  };
}

/** A lista vai numa chave e a hora em outra: lista igual só regrava a hora. */
export function serializePoints(points: SafePoint[]): string {
  return JSON.stringify({ v: VERSION, points });
}

/** Lê o que foi guardado; null se não houver nada ou se estiver em outro formato. */
export function parsePointsCache(rawPoints: string | null, rawSavedAt: string | null): CachedPoints | null {
  const savedAt = num(Number(rawSavedAt));
  if (!rawPoints || !rawSavedAt || savedAt === null) return null;
  try {
    const v = JSON.parse(rawPoints) as { v?: unknown; points?: unknown };
    if (v.v !== VERSION || !Array.isArray(v.points)) return null;
    return { savedAt, points: v.points.flatMap((p) => parsePoint(p) ?? []) };
  } catch {
    return null;
  }
}

const two = (n: number) => String(n).padStart(2, "0");

/** "hoje às 14:30", "ontem às 09:05" ou "08/12 às 14:30" (hora do aparelho). */
export function formatSavedAt(savedAt: number, now: number): string {
  const saved = new Date(savedAt);
  const today = new Date(now);
  const time = `${two(saved.getHours())}:${two(saved.getMinutes())}`;
  const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  if (sameDay(saved, today)) return `hoje às ${time}`;
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  if (sameDay(saved, yesterday)) return `ontem às ${time}`;
  return `${two(saved.getDate())}/${two(saved.getMonth() + 1)} às ${time}`;
}

/** Aviso do mapa quando a lista vem do aparelho: "Sem conexão. Lista de pontos de hoje às 14:30." */
export const offlineListNotice = (savedAt: number, now: number) => `Sem conexão. Lista de pontos de ${formatSavedAt(savedAt, now)}.`;
