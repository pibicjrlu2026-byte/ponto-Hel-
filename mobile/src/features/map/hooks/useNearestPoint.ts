import { useMemo } from "react";
import type { SafePointsState } from "@/features/points/hooks/useSafePoints";
import { findNearest, type Coordinates } from "@/shared/geo/geo";

export function useNearestPoint(me: Coordinates | null, points: SafePointsState) {
  return useMemo(() => (me && points.status === "ready" ? findNearest(me, points.points) : null), [me, points]);
}
