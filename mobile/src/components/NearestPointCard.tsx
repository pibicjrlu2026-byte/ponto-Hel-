import { StyleSheet, Text, View } from "react-native";
import { useGuardedAction } from "@/hooks/useGuardedAction";
import { formatDistance } from "@/lib/geo";
import { openWalkingNavigation } from "@/lib/navigation";
import type { SafePoint } from "@/lib/points";
import { usePalette } from "@/lib/theme";
import { ActionButton } from "./ActionButton";

type Props = { point: SafePoint; distance: number };

export function NearestPointCard({ point, distance }: Props) {
  const palette = usePalette();
  const { trigger, isRunning } = useGuardedAction(() => openWalkingNavigation(point));

  return (
    <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
      <Text style={[styles.overline, { color: palette.muted }]}>Ponto mais próximo · {formatDistance(distance)}</Text>
      <Text style={[styles.title, { color: palette.text }]}>{point.name}</Text>
      {point.address ? <Text style={[styles.body, { color: palette.muted }]}>{point.address}</Text> : null}
      <ActionButton
        label="Me leve até lá"
        busyLabel="Abrindo o mapa…"
        busy={isRunning}
        background={palette.primary}
        color={palette.onPrimary}
        accessibilityHint="Abre a rota a pé no app de mapas do celular"
        onPress={() => void trigger()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 18, padding: 16, gap: 8 },
  overline: { fontSize: 14 },
  title: { fontSize: 20, fontWeight: "700" },
  body: { fontSize: 16, lineHeight: 22 },
});
