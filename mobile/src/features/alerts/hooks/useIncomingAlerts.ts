import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { useMembershipState } from "@/features/team/hooks/useMembership";
import { markAlertReceiver } from "@/features/notifications/data/alertChannels";
import { announce } from "@/shared/a11y/announce";
import { firestoreAlertsRepository, type AlertsRepository } from "../data/alertsRepository";
import { newAlertAnnouncement, newestFirst } from "../domain/incomingAlert";
import type { IncomingAlert } from "../domain/types";

/** Alertas recebidos em tempo real (os próprios e, para a equipe, os do ponto); avisa o leitor de tela quando chega um novo. */
export function useIncomingAlerts(repo: AlertsRepository = firestoreAlertsRepository) {
  const { user } = useAuth();
  const { state: team } = useMembershipState();
  const pointUid = team.status === "member" ? team.membership.pointUid : null;
  const [alerts, setAlerts] = useState<IncomingAlert[]>([]);
  const [error, setError] = useState<string | null>(null);
  const known = useRef<Set<string> | null>(null);

  useEffect(() => {
    if (!user) return;
    const lists: Record<"own" | "point", IncomingAlert[] | null> = { own: null, point: null };
    const update = (key: "own" | "point") => (next: IncomingAlert[]) => {
      // Na primeira carga de cada lista nada é anunciado: só o que chega depois.
      const fresh = lists[key] && known.current ? next.filter((a) => a.status === "open" && !known.current!.has(a.id)) : [];
      lists[key] = next;
      const list = newestFirst([...(lists.own ?? []), ...(lists.point ?? [])]);
      if (fresh[0]) announce(newAlertAnnouncement(fresh[0]));
      known.current = new Set(list.map((a) => a.id));
      setAlerts(list);
    };
    const onError = () => setError("Não foi possível carregar os alertas.");
    const stopOwn = repo.watchIncoming(user.uid, update("own"), onError);
    const stopPoint = pointUid ? repo.watchPoint(pointUid, update("point"), onError) : null;
    return () => {
      stopOwn();
      stopPoint?.();
    };
  }, [user, repo, pointUid]);

  // Quem recebe alertas ganha os canais de aviso no aparelho (issue #142).
  const receiver = pointUid !== null || alerts.length > 0;
  useEffect(() => {
    if (receiver) void markAlertReceiver();
  }, [receiver]);

  return { alerts, error, repo };
}
