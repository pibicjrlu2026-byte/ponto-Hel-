import { useEffect, useState } from "react";
import { ApiError } from "@/shared/api/client";
import { useNow } from "@/shared/hooks/useNow";
import { fetchSafetyCode } from "../data/safetyCodeApi";
import { toSnapshot, viewAt, type SafetyCodeResponse, type SafetyCodeSnapshot, type SafetyCodeView } from "../domain/safetyCode";

const TICK_MS = 1000;
const RETRY_MS = 30_000;
/** Espera um pouco depois da troca para não pedir o código antigo de novo. */
const AFTER_ROTATION_MS = 1500;
const FORBIDDEN = 403;
const NOT_FOUND = 404;

export type SafetyCodeState =
  | { status: "loading" }
  | { status: "ready"; view: SafetyCodeView }
  /** Sem acesso: alerta encerrado ou ponto ainda não liberado. */
  | { status: "unavailable" }
  | { status: "error" };

/** Busca o código do ponto, conta o tempo até a troca e busca o novo quando ele muda. */
export function useSafetyCode(pointId: string | null, load: (id: string) => Promise<SafetyCodeResponse> = fetchSafetyCode): SafetyCodeState {
  const [snapshot, setSnapshot] = useState<SafetyCodeSnapshot | null>(null);
  const [failure, setFailure] = useState<"unavailable" | "error" | null>(null);
  const [attempt, setAttempt] = useState(0);
  const now = useNow(TICK_MS, Boolean(pointId));

  useEffect(() => {
    if (!pointId) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    load(pointId)
      .then((r) => {
        if (!alive) return;
        const snap = toSnapshot(r, Date.now());
        setSnapshot(snap);
        setFailure(null);
        timer = setTimeout(() => setAttempt((n) => n + 1), Math.max(0, snap.expiresAt - Date.now()) + AFTER_ROTATION_MS);
      })
      .catch((e: unknown) => {
        if (!alive) return;
        const denied = e instanceof ApiError && (e.status === FORBIDDEN || e.status === NOT_FOUND);
        setFailure(denied ? "unavailable" : "error");
        if (denied) setSnapshot(null);
        else timer = setTimeout(() => setAttempt((n) => n + 1), RETRY_MS);
      });
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
    };
  }, [pointId, load, attempt]);

  if (failure === "unavailable") return { status: "unavailable" };
  if (snapshot) return { status: "ready", view: viewAt(snapshot, now) };
  return failure ? { status: "error" } : { status: "loading" };
}
