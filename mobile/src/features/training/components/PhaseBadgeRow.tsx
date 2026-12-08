import { StyleSheet, View } from "react-native";
import { spacing } from "@/shared/ui/theme";
import { phaseBadge } from "../domain/badges";
import type { TrainingModule } from "../domain/types";
import { HeloBadge } from "./HeloBadge";

/** Coleção de medalhas das lições: conquistadas coloridas, as outras com cadeado. */
export function PhaseBadgeRow({ modules, earned, size = 44 }: { modules: TrainingModule[]; earned: boolean[]; size?: number }) {
  return (
    <View testID="training-badges" style={styles.row}>
      {modules.map((m, i) => (
        <HeloBadge
          key={m.id}
          testID={`training-badge-${m.id}`}
          icon={phaseBadge(m).icon}
          size={size}
          locked={!earned[i]}
          label={`${m.title}: ${earned[i] ? "emblema conquistado" : "emblema bloqueado"}`}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: spacing.sm },
});
