import { isCriterionId, sortCriteria, type CriterionId } from "./criteria.js";

export type DecisionStatus = "liberado" | "bloqueado";
export type PointStatus = DecisionStatus | "pending";

export const REASON_MAX_LENGTH = 500;
const POINT_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;

export type DecisionInput = { pointId: string; status: DecisionStatus; criteria: CriterionId[]; reason: string | null };

/** Registro só de inclusão em points/{uid}/decisions: quem decidiu, quando, o checklist e o motivo. */
export type DecisionRecord = DecisionInput & { previousStatus: PointStatus; adminUid: string; adminName: string | null; at: number };

/** Corpo de POST /api/admin/points/decide; null se fora do formato. */
export function parseDecision(body: unknown): DecisionInput | null {
  if (typeof body !== "object" || body === null) return null;
  const b = body as Record<string, unknown>;
  if (typeof b.pointId !== "string" || !POINT_ID_PATTERN.test(b.pointId)) return null;
  if (b.status !== "liberado" && b.status !== "bloqueado") return null;
  if (!Array.isArray(b.criteria) || !b.criteria.every(isCriterionId)) return null;
  if (b.reason !== undefined && b.reason !== null && typeof b.reason !== "string") return null;
  const reason = typeof b.reason === "string" ? b.reason.trim() : "";
  if (reason.length > REASON_MAX_LENGTH) return null;
  return { pointId: b.pointId, status: b.status, criteria: sortCriteria(b.criteria), reason: reason || null };
}
