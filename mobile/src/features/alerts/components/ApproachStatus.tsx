import { StyleSheet, Text, View } from "react-native";
import { useNow } from "@/shared/hooks/useNow";
import { spacing, usePalette } from "@/shared/ui/theme";
import type { AlertsRepository } from "../data/alertsRepository";
import { approachText, staleText } from "../domain/approach";
import type { IncomingAlert } from "../domain/types";
import { useApproach } from "../hooks/useApproach";

const STALE_CHECK_MS = 30_000;

/** Distância e tempo a pé da vítima até o ponto, atualizados a cada lote do trajeto (issue #107). */
export function ApproachStatus({ alert, repo }: { alert: IncomingAlert; repo: AlertsRepository }) {
  const palette = usePalette();
  const approach = useApproach(alert, repo);
  const now = useNow(STALE_CHECK_MS, approach !== null);
  if (!approach) return null;
  const stale = staleText(approach.recordedAt, now);
  return (
    <View style={styles.box} accessibilityLiveRegion="polite">
      <Text style={[styles.main, { color: palette.text }]}>{approachText(approach.distanceM, approach.stage)}</Text>
      {stale ? <Text style={[styles.meta, { color: palette.muted }]}>{stale}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: spacing.xs },
  main: { fontSize: 17, fontWeight: "700", lineHeight: 23 },
  meta: { fontSize: 15 },
});
