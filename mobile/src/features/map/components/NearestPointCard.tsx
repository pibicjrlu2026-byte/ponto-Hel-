import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { CallButton } from "@/features/emergency/components/CallButton";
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
  onReview?: () => void;
};

const dialable = (phone: string) => phone.replace(/[^\d+]/g, "");

function PointDetails({ point, onReview }: Pick<Props, "point" | "onReview">) {
  const palette = usePalette();
  const muted = [styles.body, { color: palette.muted }];
  return (
    <View style={styles.details}>
      {onReview ? <ActionButton testID="review-open" label="Avaliar este ponto" onPress={onReview} /> : null}
      {point.address ? <Text style={muted}>{point.address}</Text> : null}
      {point.hours ? <Text style={muted}>Horário: {point.hours}</Text> : null}
      {point.phone ? (
        <CallButton
          number={dialable(point.phone)}
          label={`Ligar para o ponto: ${point.phone}`}
          message="O número fica no registro de chamadas do celular. Em Sobre e transparência você vê como apagar."
        />
      ) : null}
    </View>
  );
}

/** Só o essencial à vista (nome, distância, "Me leve até lá"); o resto fica em "Detalhes" (issue #54). */
export function NearestPointCard({ point, distance, chosen = false, onGuide, onReview }: Props) {
  const palette = usePalette();
  const [expanded, setExpanded] = useState(false);
  return (
    <View style={styles.card}>
      <Text style={[styles.overline, { color: palette.muted }]}>
        {[chosen ? "Ponto escolhido" : "Ponto mais próximo", distance !== null ? formatDistance(distance) : null].filter(Boolean).join(" · ")}
      </Text>
      <Text style={[styles.title, { color: palette.text }]}>{point.name}</Text>
      {point.training ? <TrainingBadge label={publicBadgeText(point.training)} /> : null}
      <ActionButton testID="guide-start" label="Me leve até lá" variant="primary" accessibilityHint="Mostra a rota a pé no mapa e guia até o ponto" onPress={onGuide} />
      <ActionButton
        testID="point-details"
        label={expanded ? "Esconder detalhes" : "Detalhes do ponto"}
        accessibilityState={{ expanded }}
        onPress={() => setExpanded((e) => !e)}
      />
      {expanded ? <PointDetails point={point} onReview={onReview} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  details: { gap: spacing.sm },
  overline: { fontSize: 14 },
  title: { fontSize: 20, fontWeight: "700" },
  body: { fontSize: 16, lineHeight: 22 },
});
