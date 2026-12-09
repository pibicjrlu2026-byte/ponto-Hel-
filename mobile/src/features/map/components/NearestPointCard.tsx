import { StyleSheet, Text, View } from "react-native";
import type { SafePoint } from "@/features/points/domain/types";
import { TrainingBadge } from "@/features/training/components/TrainingBadge";
import { publicBadgeText } from "@/features/training/domain/statusText";
import { formatDistance } from "@/shared/geo/geo";
import { ActionButton } from "@/shared/ui/ActionButton";
import { spacing, usePalette } from "@/shared/ui/theme";

type Props = {
  point: SafePoint;
  /** null sem localização (ponto escolhido na lista). */
  distance: number | null;
  /** O ponto veio da lista (issue #114), não é o mais próximo. */
  chosen?: boolean;
  onGuide: () => void;
  /** Abre a folha de detalhes (issue #186). */
  onDetails: () => void;
};

/** Só o essencial à vista (nome, distância, "Me leve até lá"); o resto fica na folha de detalhes (issues #54 e #186). */
export function NearestPointCard({ point, distance, chosen = false, onGuide, onDetails }: Props) {
  const palette = usePalette();
  return (
    <View style={styles.card}>
      <Text style={[styles.overline, { color: palette.muted }]}>
        {[chosen ? "Ponto escolhido" : "Ponto mais próximo", distance !== null ? formatDistance(distance) : null].filter(Boolean).join(" · ")}
      </Text>
      <Text style={[styles.title, { color: palette.text }]}>{point.name}</Text>
      {point.training ? <TrainingBadge label={publicBadgeText(point.training)} /> : null}
      <ActionButton testID="guide-start" label="Me leve até lá" variant="primary" accessibilityHint="Mostra a rota a pé no mapa e guia até o ponto" onPress={onGuide} />
      <ActionButton testID="point-details" label="Detalhes do ponto" accessibilityHint="Abre endereço, horário, telefone e avaliação" onPress={onDetails} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  overline: { fontSize: 14 },
  title: { fontSize: 20, fontWeight: "700" },
});
