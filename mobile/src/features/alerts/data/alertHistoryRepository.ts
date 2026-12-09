import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { securePointsCache } from "@/features/points/data/pointsCacheStore";
import { apiRequest } from "@/shared/api/client";
import { getFirebase } from "@/shared/firebase/client";
import { trimmedOrNull } from "@/shared/validation/text";
import { RATING_COMMENT_MAX, type AlertHistoryRepository, type SentRequest } from "../domain/history";

type ApiRequest = Omit<SentRequest, "point"> & { point: (Omit<NonNullable<SentRequest["point"]>, "pointName"> & { pointName?: string | null }) | null };

/** Nomes dos pontos pela lista guardada no aparelho (a API não devolve nomes). */
async function pointNames(): Promise<Map<string, string>> {
  const points = (await securePointsCache.load().catch(() => null))?.points ?? [];
  return new Map(points.map((p) => [p.id, p.name]));
}

/**
 * Pedidos enviados pela API (a ligação com ela fica em alertSenders, que só o
 * servidor lê). A avaliação vai direto ao Firestore, em alerts/{id}/ratings/sender:
 * o ID fixo não leva o uid dela e o ponto não lê.
 */
export const apiAlertHistoryRepository: AlertHistoryRepository = {
  async listSent() {
    const [{ requests }, names] = await Promise.all([apiRequest<{ requests: ApiRequest[] }>("/api/alerts?action=history", { auth: true }), pointNames()]);
    return requests.map((r) => ({ ...r, point: r.point ? { ...r.point, pointName: names.get(r.point.pointId) ?? null } : null }));
  },

  async rate(alertId, rating, comment) {
    const text = trimmedOrNull(comment, RATING_COMMENT_MAX);
    await setDoc(doc(getFirebase().db, "alerts", alertId, "ratings", "sender"), { rating, ...(text ? { comment: text } : {}), createdAt: serverTimestamp() });
  },
};
