import { useEffect, useRef, useState } from "react";
import { Vibration } from "react-native";
import { announce } from "@/shared/a11y/announce";
import { distanceInMeters, type Coordinates } from "@/shared/geo/geo";
import { useNow } from "@/shared/hooks/useNow";
import type { AlertsRepository, TrailFix } from "../data/alertsRepository";
import { APPROACH_ANNOUNCEMENT, APPROACH_VIBRATION_MS, isTrackingActive, noticeFor, stageFor, type ApproachStage } from "../domain/approach";
import { alertLocation } from "../domain/incomingAlert";
import type { IncomingAlert } from "../domain/types";

/** Confere a cada 30 s se o acompanhamento ainda vale (os 30 min do trajeto). */
const CHECK_MS = 30_000;

export type Approach = { distanceM: number; stage: ApproachStage; recordedAt: number | null };

/**
 * No app do estabelecimento: distância da vítima até o ponto pelo último lote
 * do trajeto. Vibra ao entrar no raio de 150 m e ao chegar; para ao encerrar o
 * alerta ou quando o trajeto deixa de ser compartilhado (issue #107).
 */
export function useApproach(alert: IncomingAlert, repo: AlertsRepository): Approach | null {
  const now = useNow(CHECK_MS);
  const active = alert.toType === "company" && isTrackingActive(alert, now);
  const [point, setPoint] = useState<Coordinates | null>(null);
  const [latest, setLatest] = useState<TrailFix | null>(null);
  const stage = useRef<ApproachStage | null>(null);
  const [shown, setShown] = useState<ApproachStage | null>(null);

  useEffect(() => {
    if (!active || !alert.toUid) return;
    let alive = true;
    repo
      .pointLocation(alert.toUid)
      .then((p) => alive && setPoint(p))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [active, alert.toUid, repo]);

  useEffect(() => {
    if (!active) return;
    return repo.watchLatestFix(alert.id, setLatest, () => undefined);
  }, [active, alert.id, repo]);

  const victim = latest?.coords ?? alertLocation(alert);
  const distanceM = active && point && victim ? distanceInMeters(point, victim) : null;

  useEffect(() => {
    if (distanceM === null) return;
    const next = stageFor(distanceM, stage.current);
    const notice = noticeFor(stage.current, next);
    stage.current = next;
    setShown(next);
    if (notice) {
      Vibration.vibrate(APPROACH_VIBRATION_MS[notice]);
      announce(APPROACH_ANNOUNCEMENT[notice]);
    }
  }, [distanceM]);

  useEffect(() => {
    if (!active) Vibration.cancel();
  }, [active]);
  useEffect(() => () => Vibration.cancel(), []);

  if (distanceM === null) return null;
  return { distanceM, stage: shown ?? stageFor(distanceM, null), recordedAt: latest?.recordedAt ?? null };
}
