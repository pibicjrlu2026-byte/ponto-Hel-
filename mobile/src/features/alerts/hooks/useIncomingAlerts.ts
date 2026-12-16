import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { markAlertReceiver } from "@/features/notifications/data/alertChannels";
import { announce } from "@/shared/a11y/announce";
import { firestoreAlertsRepository, type AlertsRepository } from "../data/alertsRepository";
import { newAlertAnnouncement, newestFirst } from "../domain/incomingAlert";
import type { IncomingAlert } from "../domain/types";

/** Alertas recebidos em tempo real; avisa o leitor de tela quando chega um novo. */
export function useIncomingAlerts(repo: AlertsRepository = firestoreAlertsRepository) {
  const { user } = useAuth();
  const [alerts, setAlerts] = useState<IncomingAlert[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const known = useRef<Set<string> | null>(null);

  useEffect(() => {
    if (!user) return;
    let loaded = false;
    const update = (next: IncomingAlert[]) => {
      // Na primeira carga nada é anunciado: só o que chega depois.
      const fresh = loaded && known.current ? next.filter((a) => a.status === "open" && !known.current!.has(a.id)) : [];
      loaded = true;
      const list = newestFirst(next);
      if (fresh[0]) announce(newAlertAnnouncement(fresh[0]));
      known.current = new Set(list.map((a) => a.id));
      setAlerts(list);
      setLoaded(true);
      setError(null);
    };
    return repo.watchIncoming(user.uid, update, () => setError("Não foi possível carregar os alertas."));
  }, [user, repo]);

  // Quem recebe alertas ganha os canais de aviso no aparelho (issue #142).
  const receiver = alerts.length > 0;
  useEffect(() => {
    if (receiver) void markAlertReceiver();
  }, [receiver]);

  /** Antes da primeira resposta não dá para dizer que não há nenhum. */
  return { alerts, loading: !loaded && !error, error, repo };
}
