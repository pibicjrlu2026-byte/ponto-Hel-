import { EMERGENCY_NUMBER } from "@/features/emergency/emergencyNumber";
import type { Coordinates } from "@/shared/geo/geo";
import type { PointRole } from "./helpMessages";
import type { SendResult } from "./types";

/**
 * Pedido de ajuda que ainda não saiu (sem internet), guardado no aparelho até
 * ser entregue ou cancelado (issue #75). Só o necessário para reenviar com a
 * MESMA chave: nada de nome, e só um pedido por vez (nunca um histórico).
 * coords/recordedAt: a posição da tela do mapa na hora do pedido. role: o papel
 * do ponto (mais próximo, escolhido na lista ou destino do modo GPS).
 */
export type PendingHelp = {
  key: string;
  uid: string;
  coords: Coordinates | null;
  recordedAt: number;
  pointId: string | null;
  role: PointRole;
};

/**
 * Depois disso o pedido guardado é descartado: um alerta de mais de 1 h,
 * com a posição de 1 h atrás, pode mandar alguém para o lugar errado. Provisório,
 * a confirmar com a equipe e as especialistas do projeto.
 */
export const PENDING_MAX_MINUTES = 60;
const MS_PER_MINUTE = 60_000;

const KEY_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;
const VERSION = 1;

const ROLES: readonly PointRole[] = ["nearest", "chosen", "destination"];
/** Sem ponto, o papel não importa: o servidor procura o mais próximo. */
const roleFor = (role: unknown, pointId: string | null): PointRole => (pointId && ROLES.includes(role as PointRole) ? (role as PointRole) : "nearest");

export function newPendingHelp(req: { uid: string; coords: Coordinates | null; pointId: string | null; role?: PointRole }, key: string, now: number): PendingHelp {
  return { key, uid: req.uid, coords: req.coords, recordedAt: now, pointId: req.pointId, role: roleFor(req.role, req.pointId) };
}

export const isPendingExpired = (p: PendingHelp, now: number) => now - p.recordedAt >= PENDING_MAX_MINUTES * MS_PER_MINUTE;

const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

export function serializePendingHelp(p: PendingHelp): string {
  return JSON.stringify({ v: VERSION, ...p });
}

/** Lê o pedido guardado; null se não houver ou se estiver estragado. */
export function parsePendingHelp(raw: string | null): PendingHelp | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Record<string, unknown>;
    if (v.v !== VERSION || typeof v.key !== "string" || !KEY_PATTERN.test(v.key)) return null;
    if (typeof v.uid !== "string" || !v.uid || !finite(v.recordedAt)) return null;
    const c = v.coords as { latitude?: unknown; longitude?: unknown } | null;
    const coords = c && finite(c.latitude) && finite(c.longitude) ? { latitude: c.latitude, longitude: c.longitude } : null;
    const pointId = typeof v.pointId === "string" && v.pointId ? v.pointId : null;
    return { key: v.key, uid: v.uid, coords, recordedAt: v.recordedAt, pointId, role: roleFor(v.role, pointId) };
  } catch {
    return null;
  }
}

/** Posição mais recente que a do pedido, se o GPS tiver uma (o reenvio leva onde ela está agora). */
export function freshestFix(p: PendingHelp, latest: { latitude: number; longitude: number; timestamp: number } | null) {
  if (latest && (!p.coords || latest.timestamp > p.recordedAt)) {
    return { coords: { latitude: latest.latitude, longitude: latest.longitude }, recordedAt: latest.timestamp };
  }
  return { coords: p.coords, recordedAt: p.recordedAt };
}

/**
 * O pedido saiu e pode sair da fila: alguém foi avisado, ou não havia ninguém
 * para avisar (não adianta reenviar). Tudo falhou = continua na fila.
 */
export const leftTheQueue = (r: SendResult) => r.sent > 0 || r.failed === 0;

const two = (n: number) => String(n).padStart(2, "0");
const clock = (ms: number) => {
  const d = new Date(ms);
  return `${two(d.getHours())}:${two(d.getMinutes())}`;
};

/** Cartão do pedido que ainda não saiu. */
export const PENDING_TITLE = "O alerta ainda não saiu";
export const pendingMessage = (p: PendingHelp) =>
  `Sem conexão. Ele foi guardado às ${clock(p.recordedAt)} e sai sozinho quando a internet voltar. Se estiver em perigo, ligue para o ${EMERGENCY_NUMBER}.`;
export const PENDING_ANNOUNCEMENT = `O alerta ainda não saiu. Ele sai quando a internet voltar. Se estiver em perigo, ligue para o ${EMERGENCY_NUMBER}.`;

export const CANCEL_PENDING_CONFIRM = {
  title: "Cancelar o alerta?",
  message: "Ele ainda não saiu e não vai mais sair. Nada fica guardado no celular.",
  confirmLabel: "Cancelar alerta",
  cancelLabel: "Voltar",
} as const;
export const PENDING_CANCELLED = { title: "Alerta cancelado", message: "O alerta não vai sair." } as const;
