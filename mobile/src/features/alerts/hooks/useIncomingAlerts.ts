import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { announce } from "@/shared/a11y/announce";
import { firestoreAlertsRepository, type AlertsRepository } from "../data/alertsRepository";
import { newAlertAnnouncement } from "../domain/incomingAlert";
import type { IncomingAlert } from "../domain/types";

/** Alertas recebidos em tempo real; avisa o leitor de tela quando chega um novo. */
export function useIncomingAlerts(repo: AlertsRepository = firestoreAlertsRepository) {
  const { user } = useAuth();
  const [alerts, setAlerts] = useState<IncomingAlert[]>([]);
  const [error, setError] = useState<string | null>(null);
  const known = useRef<Set<string> | null>(null);

  useEffect(() => {
    if (!user) return;
    return repo.watchIncoming(
      user.uid,
      (list) => {
        const fresh = known.current ? list.filter((a) => a.status === "open" && !known.current!.has(a.id)) : [];
        if (fresh[0]) announce(newAlertAnnouncement(fresh[0]));
        known.current = new Set(list.map((a) => a.id));
        setAlerts(list);
      },
      () => setError("Não foi possível carregar os alertas."),
    );
  }, [user, repo]);

  return { alerts, error, repo };
}
