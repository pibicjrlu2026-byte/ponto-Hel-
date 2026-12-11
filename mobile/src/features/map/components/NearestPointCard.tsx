import { Pressable, StyleSheet, Text, View } from "react-native";
import type { SafePoint } from "@/features/points/domain/types";
import { TrainingBadge } from "@/features/training/components/TrainingBadge";
import { publicBadgeText } from "@/features/training/domain/statusText";
import { formatDistance } from "@/shared/geo/geo";
import { ActionButton } from "@/shared/ui/ActionButton";
import { fontSize, spacing, usePalette } from "@/shared/ui/theme";

type Props = {
  point: SafePoint;
  /** null sem localização (ponto escolhido na lista). */
  distance: number | null;
  /** O ponto veio da lista (issue #114), não é o mais próximo. */
  chosen?: boolean;
  onGuide: () => void;
  /** Abre a folha de detalhes (issue #186): toque no nome do ponto. */
  onDetails: () => void;
};

/**
 * Só o essencial à vista: nome e distância (toque abre os detalhes) e um único
 * botão, "Me leve até lá". Endereço, horário e telefone ficam na folha (issues #54 e #186).
 */
export function NearestPointCard({ point, distance, chosen = false, onGuide, onDetails }: Props) {
  const palette = usePalette();
  const overline = [chosen ? "Ponto escolhido" : "Ponto mais próximo", distance !== null ? formatDistance(distance) : null].filter(Boolean).join(" · ");
  return (
    <View style={styles.card}>
      <Pressable
        testID="point-details"
        accessibilityRole="button"
        accessibilityLabel={`Detalhes do ponto: ${point.name}`}
        accessibilityHint="Abre endereço, horário, telefone e avaliação"
        onPress={onDetails}
        style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}
      >
        <View style={styles.info}>
          <Text style={[styles.overline, { color: palette.muted }]}>{overline.toUpperCase()}</Text>
          <Text style={[styles.title, { color: palette.text }]}>{point.name}</Text>
          {point.training ? <TrainingBadge label={publicBadgeText(point.training)} /> : null}
        </View>
        <Text style={[styles.chevron, { color: palette.muted }]} importantForAccessibility="no" accessibilityElementsHidden>
          ›
        </Text>
      </Pressable>
      <ActionButton testID="guide-start" label="Me leve até lá" accessibilityHint="Mostra a rota a pé no mapa e guia até o ponto" onPress={onGuide} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  info: { flex: 1, gap: 4 },
  overline: { fontSize: 12, fontWeight: "600", letterSpacing: 0.8 },
  title: { fontSize: fontSize.cardTitle, fontWeight: "700" },
  chevron: { fontSize: 30, fontWeight: "300" },
});
