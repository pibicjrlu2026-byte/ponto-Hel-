import { useRef } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { CallButton } from "@/features/emergency/components/CallButton";
import type { SafePoint } from "@/features/points/domain/types";
import { TrainingBadge } from "@/features/training/components/TrainingBadge";
import { publicBadgeText } from "@/features/training/domain/statusText";
import { useReduceMotion } from "@/shared/a11y/useReduceMotion";
import { formatDistance } from "@/shared/geo/geo";
import { ActionButton } from "@/shared/ui/ActionButton";
import { fontSize, radius, spacing, useIsDark, usePalette } from "@/shared/ui/theme";
import { OPEN_STATUS_TEXT, openStatus } from "../domain/pointFilters";

/** Fração máxima da tela que a folha cobre; o resto mostra o mapa por trás. */
const MAX_SCREEN_SHARE = 0.85;
const BACKDROP_OPACITY = 0.4;

type Props = {
  /** Ponto aberto; null fecha a folha. */
  point: SafePoint | null;
  /** null sem localização. */
  distance: number | null;
  onClose: () => void;
  onGuide: (point: SafePoint) => void;
  /** Só para usuária com conta. */
  onReview?: (point: SafePoint) => void;
  /** Só quando o ponto ainda não é o da rota e do pedido de ajuda. */
  onChoose?: (point: SafePoint) => void;
  now?: () => Date;
};

const dialable = (phone: string) => phone.replace(/[^\d+]/g, "");

/**
 * Detalhes de um ponto numa folha por baixo (issue #186): abre ao tocar no
 * marcador, em "Detalhes do ponto" e na lista. Fecha pelo botão voltar do
 * celular, tocando fora ou em "Fechar".
 */
export function PointDetailsModal({ point, distance, onClose, onGuide, onReview, onChoose, now = () => new Date() }: Props) {
  const palette = usePalette();
  const dark = useIsDark();
  const reduceMotion = useReduceMotion();
  const { height } = useWindowDimensions();
  // Mantém o conteúdo durante a animação de saída.
  const last = useRef<SafePoint | null>(point);
  if (point) last.current = point;
  const shown = point ?? last.current;
  const muted = [styles.body, { color: palette.muted }];
  const act = (fn: (p: SafePoint) => void) => () => {
    if (!shown) return;
    onClose();
    fn(shown);
  };

  return (
    <Modal visible={point !== null} transparent statusBarTranslucent animationType={reduceMotion ? "none" : "slide"} onRequestClose={onClose}>
      <View style={styles.root}>
        <Pressable
          testID="point-details-backdrop"
          accessibilityRole="button"
          accessibilityLabel="Fechar detalhes"
          onPress={onClose}
          style={[StyleSheet.absoluteFill, { backgroundColor: `rgba(0,0,0,${BACKDROP_OPACITY})` }]}
        />
        {shown ? (
          <SafeAreaView
            edges={["bottom"]}
            accessibilityViewIsModal
            style={[styles.sheet, { backgroundColor: palette.elevated, borderColor: dark ? palette.border : "transparent", maxHeight: height * MAX_SCREEN_SHARE }]}
          >
            <ScrollView contentContainerStyle={styles.content}>
              <Text testID="point-details-name" accessibilityRole="header" style={[styles.title, { color: palette.text }]}>
                {shown.name}
              </Text>
              <Text style={muted}>
                {[distance !== null ? formatDistance(distance) : null, shown.activity, OPEN_STATUS_TEXT[openStatus(shown.hours, now(), shown.schedule)]].filter(Boolean).join(" · ")}
              </Text>
              {shown.training ? <TrainingBadge label={publicBadgeText(shown.training)} /> : null}
              {shown.address ? <Text style={muted}>{shown.address}</Text> : null}
              {shown.hours ? <Text style={muted}>Horário: {shown.hours}</Text> : null}
              {shown.phone ? (
                <CallButton
                  number={dialable(shown.phone)}
                  label={`Ligar para o ponto: ${shown.phone}`}
                  message="O número fica no registro de chamadas do celular. Em Sobre e transparência você vê como apagar."
                />
              ) : null}
              <ActionButton testID="details-guide" label="Me leve até lá" variant="primary" accessibilityHint="Mostra a rota a pé no mapa e guia até o ponto" onPress={act(onGuide)} />
              {onChoose ? (
                <ActionButton testID="details-choose" label="Escolher este ponto" accessibilityHint="Usa este ponto para a rota e o pedido de ajuda" onPress={act(onChoose)} />
              ) : null}
              {onReview ? <ActionButton testID="review-open" label="Avaliar este ponto" onPress={act(onReview)} /> : null}
              <ActionButton testID="point-details-close" label="Fechar" onPress={onClose} />
            </ScrollView>
          </SafeAreaView>
        ) : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: "flex-end" },
  sheet: { borderTopLeftRadius: radius.card, borderTopRightRadius: radius.card, borderWidth: StyleSheet.hairlineWidth },
  content: { padding: spacing.lg, gap: spacing.sm },
  title: { fontSize: fontSize.cardTitle, fontWeight: "700" },
  body: { fontSize: 16, lineHeight: 22 },
});
